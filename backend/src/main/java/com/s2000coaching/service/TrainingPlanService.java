package com.s2000coaching.service;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.SetLogRepository;
import com.s2000coaching.repository.TrainingPlanDayRepository;
import com.s2000coaching.repository.TrainingPlanExerciseRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Plan authoring: the coach's templates and member plans, and the programmes members write for
 * themselves, with the days and exercises inside them. Assigning a template deep-copies it, so
 * later edits to either side stay independent. The coach only reads a member's own programmes.
 */
@Service
public class TrainingPlanService {

	/** A programme has at least one and at most seven training days. */
	static final int MIN_DAYS = 1;
	static final int MAX_DAYS = 7;
	/** How many programmes of their own a member may keep. */
	static final int MAX_OWN_PLANS = 10;

	private final TrainingPlanRepository planRepository;
	private final TrainingPlanDayRepository dayRepository;
	private final TrainingPlanExerciseRepository planExerciseRepository;
	private final WorkoutLogRepository workoutLogRepository;
	private final SetLogRepository setLogRepository;
	private final ExerciseService exerciseService;
	private final MemberService memberService;
	private final TrainingSystemService systemService;

	public TrainingPlanService(TrainingPlanRepository planRepository,
			TrainingPlanDayRepository dayRepository,
			TrainingPlanExerciseRepository planExerciseRepository,
			WorkoutLogRepository workoutLogRepository,
			SetLogRepository setLogRepository,
			ExerciseService exerciseService,
			MemberService memberService,
			TrainingSystemService systemService) {
		this.planRepository = planRepository;
		this.dayRepository = dayRepository;
		this.planExerciseRepository = planExerciseRepository;
		this.workoutLogRepository = workoutLogRepository;
		this.setLogRepository = setLogRepository;
		this.exerciseService = exerciseService;
		this.memberService = memberService;
		this.systemService = systemService;
	}

	/* ---------- templates ---------- */

	@Transactional(readOnly = true)
	public List<TrainingPlanResponse> listTemplates() {
		return planRepository.findAllByMemberIsNullOrderByNameAsc().stream()
				.map(TrainingPlanMapper::toResponse)
				.toList();
	}

	/**
	 * A new template starts with its first day ("Gün 1", empty); the coach adds the other days one
	 * at a time, up to seven. {@code blank} is kept for older callers and changes nothing: a plan
	 * always has at least one day.
	 */
	@Transactional
	public TrainingPlanResponse createTemplate(UpsertTrainingPlanRequest request, boolean blank) {
		TrainingPlan plan = planRepository.save(new TrainingPlan(UUID.randomUUID(), null,
				request.name().trim(), blankToNull(request.note()), false, Instant.now()));
		seedFirstDay(plan);
		return TrainingPlanMapper.toResponse(plan);
	}

	/* ---------- member plans ---------- */

	@Transactional(readOnly = true)
	public List<TrainingPlanResponse> listForMember(UUID memberId) {
		memberService.requireMember(memberId);
		// The coach's plans only; the member's own are listed apart (listOwnPlansAsCoach).
		return planRepository.findAllByMemberIdAndCreatedByMemberOrderByCreatedAtDesc(memberId, false).stream()
				.map(TrainingPlanMapper::toResponse)
				.toList();
	}

	/**
	 * Creates a plan for the member and makes it the active one — assigning a plan the member
	 * cannot see would be a surprising default. It is a copy of the template when one is given,
	 * otherwise it has its first day, "Gün 1", ready for exercises; {@code blank} changes nothing.
	 */
	@Transactional
	public TrainingPlanResponse createForMember(UUID memberId, UpsertTrainingPlanRequest request,
			UUID templateId, boolean blank) {
		Member member = memberService.requireMember(memberId);
		Instant now = Instant.now();

		// Entities carry assigned UUIDs, so save() merges and hands back a *different*,
		// managed instance. Everything after this point must use that one, or the changes
		// are made to a detached copy and quietly lost.
		TrainingPlan plan = planRepository.save(new TrainingPlan(UUID.randomUUID(), member,
				request.name().trim(), blankToNull(request.note()), true, now));

		if (templateId != null) {
			TrainingPlan template = getPlanOrThrow(templateId);
			if (!template.isTemplate()) {
				throw new BadRequestException("Yalnızca şablonlar kopyalanabilir.");
			}
			copyInto(plan, template);
		} else {
			seedFirstDay(plan);
		}

		plan.setNoticePending(true);
		deactivateOtherPlans(memberId, plan.getId());
		return TrainingPlanMapper.toResponse(plan);
	}

	/**
	 * Gives each of the members their own copy of a template or of another member's plan, and makes the copy
	 * their active plan. All members are checked before anything is written, so a bad id leaves nobody half
	 * assigned. The members' plans are independent from then on: editing one never touches the source.
	 */
	@Transactional
	public int assignCopies(UUID sourcePlanId, List<UUID> memberIds) {
		TrainingPlan source = getPlanOrThrow(sourcePlanId);
		List<Member> members = memberIds.stream().distinct().map(memberService::requireMember).toList();
		Instant now = Instant.now();
		int assigned = 0;
		for (Member member : members) {
			if (source.getMember() != null && source.getMember().getId().equals(member.getId())) {
				continue;
			}
			TrainingPlan plan = planRepository.save(new TrainingPlan(UUID.randomUUID(), member, source.getName(),
					source.getNote(), true, now));
			copyInto(plan, source);
			plan.setNoticePending(true);
			deactivateOtherPlans(member.getId(), plan.getId());
			assigned++;
		}
		return assigned;
	}

	@Transactional
	public TrainingPlanResponse updatePlan(UUID planId, UpsertTrainingPlanRequest request) {
		return rename(coachEditable(getPlanOrThrow(planId)), request);
	}

	/** The member's plan from now on; if it was not already, they are told once the coach is done with it. */
	@Transactional
	public TrainingPlanResponse activatePlan(UUID planId) {
		TrainingPlan plan = getPlanOrThrow(planId);
		boolean newToMember = !plan.isActive();
		TrainingPlanResponse activated = reactivate(plan);
		if (newToMember) {
			plan.setNoticePending(true);
		}
		return activated;
	}

	/** Back to being the active plan after a restore put another beside it: nothing new for the member, so no notice. */
	@Transactional
	public void keepActive(UUID planId) {
		reactivate(getPlanOrThrow(planId));
	}

	private TrainingPlanResponse reactivate(TrainingPlan plan) {
		if (plan.isTemplate()) {
			throw new BadRequestException("Şablonlar aktifleştirilemez; önce bir üyeye ata.");
		}
		coachEditable(plan);
		plan.setActive(true);
		plan.setUpdatedAt(Instant.now());
		deactivateOtherPlans(plan.getMember().getId(), plan.getId());
		return TrainingPlanMapper.toResponse(plan);
	}

	@Transactional
	public void deletePlan(UUID planId) {
		remove(coachEditable(getPlanOrThrow(planId)));
	}

	/* ---------- days ---------- */

	@Transactional
	public TrainingPlanResponse addDay(UUID planId, UpsertPlanDayRequest request) {
		return addDayTo(coachEditable(getPlanOrThrow(planId)), request);
	}

	@Transactional
	public TrainingPlanResponse updateDay(UUID dayId, UpsertPlanDayRequest request) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		coachEditable(day.getPlan());
		return rename(day, request);
	}

	@Transactional
	public TrainingPlanResponse deleteDay(UUID dayId) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		coachEditable(day.getPlan());
		return remove(day);
	}

	/* ---------- exercises inside a day ---------- */

	@Transactional
	public TrainingPlanResponse addExercise(UUID dayId, UpsertPlanExerciseRequest request) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		coachEditable(day.getPlan());
		return addExerciseTo(day, request);
	}

	@Transactional
	public TrainingPlanResponse updateExercise(UUID planExerciseId, UpsertPlanExerciseRequest request) {
		TrainingPlanExercise planExercise = getPlanExerciseOrThrow(planExerciseId);
		coachEditable(planExercise.getDay().getPlan());
		return update(planExercise, request);
	}

	@Transactional
	public TrainingPlanResponse deleteExercise(UUID planExerciseId) {
		TrainingPlanExercise planExercise = getPlanExerciseOrThrow(planExerciseId);
		coachEditable(planExercise.getDay().getPlan());
		return remove(planExercise);
	}

	/* ---------- the member's own programmes ---------- */

	/** The coach reads a member's own programmes; they are not in {@link #listForMember} and cannot be edited. */
	@Transactional(readOnly = true)
	public List<TrainingPlanResponse> listOwnPlansAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		return planRepository.findAllByMemberIdAndCreatedByMemberOrderByCreatedAtDesc(memberId, true).stream()
				.map(TrainingPlanMapper::toResponse)
				.toList();
	}

	/**
	 * A programme the member writes for themself, next to the coach's: it starts with "Gün 1" and is never the
	 * active plan, so the coach's plan stays what the member area opens on.
	 */
	@Transactional
	public TrainingPlanResponse createOwnPlan(Member member, UpsertTrainingPlanRequest request) {
		if (planRepository.countByMemberIdAndCreatedByMemberTrue(member.getId()) >= MAX_OWN_PLANS) {
			throw new BadRequestException("En fazla %d kendi programın olabilir; birini silip yenisini oluştur."
					.formatted(MAX_OWN_PLANS));
		}
		TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, request.name().trim(),
				blankToNull(request.note()), false, Instant.now());
		plan.setCreatedByMember(true);
		plan = planRepository.save(plan);
		seedFirstDay(plan);
		return TrainingPlanMapper.toResponse(plan);
	}

	@Transactional
	public TrainingPlanResponse updateOwnPlan(Member member, UUID planId, UpsertTrainingPlanRequest request) {
		return rename(ownedBy(member, getPlanOrThrow(planId)), request);
	}

	/** Its days' logged workouts go with it, as when the coach deletes a plan; their progress records stay. */
	@Transactional
	public void deleteOwnPlan(Member member, UUID planId) {
		remove(ownedBy(member, getPlanOrThrow(planId)));
	}

	@Transactional
	public TrainingPlanResponse addOwnDay(Member member, UUID planId, UpsertPlanDayRequest request) {
		return addDayTo(ownedBy(member, getPlanOrThrow(planId)), request);
	}

	@Transactional
	public TrainingPlanResponse updateOwnDay(Member member, UUID dayId, UpsertPlanDayRequest request) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		ownedBy(member, day.getPlan());
		return rename(day, request);
	}

	@Transactional
	public TrainingPlanResponse deleteOwnDay(Member member, UUID dayId) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		ownedBy(member, day.getPlan());
		return remove(day);
	}

	/** Only exercises from the coach's catalogue, so every one has its muscles for the muscle map. */
	@Transactional
	public TrainingPlanResponse addOwnExercise(Member member, UUID dayId, UpsertPlanExerciseRequest request) {
		TrainingPlanDay day = getDayOrThrow(dayId);
		ownedBy(member, day.getPlan());
		return addExerciseTo(day, fromCatalogue(request));
	}

	@Transactional
	public TrainingPlanResponse updateOwnExercise(Member member, UUID planExerciseId, UpsertPlanExerciseRequest request) {
		TrainingPlanExercise planExercise = getPlanExerciseOrThrow(planExerciseId);
		ownedBy(member, planExercise.getDay().getPlan());
		return update(planExercise, fromCatalogue(request));
	}

	@Transactional
	public TrainingPlanResponse deleteOwnExercise(Member member, UUID planExerciseId) {
		TrainingPlanExercise planExercise = getPlanExerciseOrThrow(planExerciseId);
		ownedBy(member, planExercise.getDay().getPlan());
		return remove(planExercise);
	}

	/** A member's own programme is theirs to edit; the coach (here and in the layout tools) only reads it. */
	static TrainingPlan coachEditable(TrainingPlan plan) {
		if (plan.isCreatedByMember()) {
			throw new BadRequestException("Bu, öğrencinin kendi programı; yalnızca öğrenci düzenleyebilir.");
		}
		return plan;
	}

	/** The member's own programme, or "not found" — the coach's plans and other members' look the same as missing. */
	private static TrainingPlan ownedBy(Member member, TrainingPlan plan) {
		if (!plan.isCreatedByMember() || plan.getMember() == null || !plan.getMember().getId().equals(member.getId())) {
			throw new NotFoundException("Program bulunamadı.");
		}
		return plan;
	}

	private static UpsertPlanExerciseRequest fromCatalogue(UpsertPlanExerciseRequest request) {
		if (request.exerciseId() == null) {
			throw new BadRequestException("Hareketi listeden seç.");
		}
		return request;
	}

	/* ---------- the edits themselves, once it is settled who may make them ---------- */

	private TrainingPlanResponse rename(TrainingPlan plan, UpsertTrainingPlanRequest request) {
		plan.setName(request.name().trim());
		plan.setNote(blankToNull(request.note()));
		plan.setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(plan);
	}

	private void remove(TrainingPlan plan) {
		// Sessions reference this plan's days, so they go first or the foreign key blocks it. The members' progress
		// (exercise_record) does not hang on the plan and stays.
		deleteLogsForDays(plan.getDays().stream().map(TrainingPlanDay::getId).toList());
		planRepository.delete(plan);
	}

	private TrainingPlanResponse addDayTo(TrainingPlan plan, UpsertPlanDayRequest request) {
		if (plan.getDays().size() >= MAX_DAYS) {
			throw new BadRequestException("Bir programda en fazla %d antrenman günü olabilir.".formatted(MAX_DAYS));
		}
		int nextOrder = plan.getDays().stream().mapToInt(TrainingPlanDay::getDayOrder).max().orElse(0) + 1;
		TrainingPlanDay day = new TrainingPlanDay(UUID.randomUUID(), plan, nextOrder, request.name().trim(),
				blankToNull(request.note()));
		// Cascaded from the managed plan; an explicit save() here would merge a second
		// instance with the same id and fail the flush.
		plan.getDays().add(day);
		plan.setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(plan);
	}

	private TrainingPlanResponse rename(TrainingPlanDay day, UpsertPlanDayRequest request) {
		day.setName(request.name().trim());
		day.setNote(blankToNull(request.note()));
		day.getPlan().setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(day.getPlan());
	}

	private TrainingPlanResponse remove(TrainingPlanDay day) {
		TrainingPlan plan = day.getPlan();
		if (plan.getDays().size() <= MIN_DAYS) {
			throw new BadRequestException("Bir programda en az %d antrenman günü olmalı; son gün silinemez."
					.formatted(MIN_DAYS));
		}
		deleteLogsForDays(List.of(day.getId()));
		plan.getDays().remove(day);
		plan.setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(plan);
	}

	private TrainingPlanResponse addExerciseTo(TrainingPlanDay day, UpsertPlanExerciseRequest request) {
		Exercise exercise = exerciseService.resolve(request.exerciseId(), request.exerciseName());
		int nextOrder = day.getExercises().stream()
				.mapToInt(TrainingPlanExercise::getDisplayOrder).max().orElse(0) + 1;

		Prescription prescription = prescriptionOf(request);
		TrainingPlanExercise planExercise = new TrainingPlanExercise(UUID.randomUUID(), day, exercise,
				nextOrder, prescription.setCount(), prescription.reps(), request.targetWeightKg(),
				request.restSeconds(), blankToNull(request.note()));
		planExercise.setSetReps(prescription.setReps());
		planExercise.setSetTypes(prescription.setTypes());
		planExercise.setSetDrops(prescription.setDrops());
		planExercise.setSetClusters(prescription.setClusters());
		planExercise.setSupersetNext(Boolean.TRUE.equals(request.supersetWithNext()));
		planExercise.setSystem(systemService.findOrNull(request.systemId()));
		day.getExercises().add(planExercise);
		day.getPlan().setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(day.getPlan());
	}

	private TrainingPlanResponse update(TrainingPlanExercise planExercise, UpsertPlanExerciseRequest request) {
		planExercise.setExercise(exerciseService.resolve(request.exerciseId(), request.exerciseName()));
		Prescription prescription = prescriptionOf(request);
		planExercise.setSetCount(prescription.setCount());
		planExercise.setReps(prescription.reps());
		planExercise.setSetReps(prescription.setReps());
		planExercise.setSetTypes(prescription.setTypes());
		planExercise.setSetDrops(prescription.setDrops());
		planExercise.setSetClusters(prescription.setClusters());
		planExercise.setSupersetNext(Boolean.TRUE.equals(request.supersetWithNext()));
		planExercise.setSystem(systemService.findOrNull(request.systemId()));
		planExercise.setTargetWeightKg(request.targetWeightKg());
		planExercise.setRestSeconds(request.restSeconds());
		planExercise.setNote(blankToNull(request.note()));
		planExercise.getDay().getPlan().setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(planExercise.getDay().getPlan());
	}

	private TrainingPlanResponse remove(TrainingPlanExercise planExercise) {
		TrainingPlanDay day = planExercise.getDay();
		// Recorded sets point at this prescription; drop them before it disappears. Their progress records stay.
		setLogRepository.deleteAllByPlanExerciseId(planExercise.getId());
		setLogRepository.flush();
		day.getExercises().remove(planExercise);
		day.getPlan().setUpdatedAt(Instant.now());
		return TrainingPlanMapper.toResponse(day.getPlan());
	}

	/* ---------- internals ---------- */

	/** Deep copy: new rows all the way down, so the two plans share nothing afterwards. */
	private void copyInto(TrainingPlan target, TrainingPlan source) {
		for (TrainingPlanDay sourceDay : source.getDays()) {
			TrainingPlanDay day = new TrainingPlanDay(UUID.randomUUID(), target, sourceDay.getDayOrder(),
					sourceDay.getName(), sourceDay.getNote());
			target.getDays().add(day);

			for (TrainingPlanExercise sourceExercise : sourceDay.getExercises()) {
				TrainingPlanExercise copy = new TrainingPlanExercise(UUID.randomUUID(), day,
						sourceExercise.getExercise(), sourceExercise.getDisplayOrder(),
						sourceExercise.getSetCount(), sourceExercise.getReps(),
						sourceExercise.getTargetWeightKg(), sourceExercise.getRestSeconds(),
						sourceExercise.getNote());
				copy.setSetReps(sourceExercise.getSetReps());
				copy.setSetTypes(sourceExercise.getSetTypes());
				copy.setSetDrops(sourceExercise.getSetDrops());
				copy.setSetClusters(sourceExercise.getSetClusters());
				copy.setSupersetNext(sourceExercise.isSupersetNext());
				copy.setSystem(sourceExercise.getSystem());
				day.getExercises().add(copy);
			}
		}
	}

	/** What a new plan starts from: its first day, empty and ready for exercises. */
	private void seedFirstDay(TrainingPlan plan) {
		plan.getDays().add(new TrainingPlanDay(UUID.randomUUID(), plan, 1, "Gün 1", null));
	}

	/** The sets and reps as stored: how many sets, the text shown for them, the per-set list and their kinds. */
	private record Prescription(int setCount, String reps, String setReps, String setTypes, String setDrops,
			String setClusters) {
	}

	/** The kinds a set can be; anything else is refused. NORMAL is a working set. */
	static final java.util.Set<String> SET_TYPES = java.util.Set.of("NORMAL", "ISINMA", "HISSETME", "TUKENIS", "BACKOFF",
			"DROP");

	/**
	 * Per-set targets win when any is given: they must be filled from set 1 without a gap
	 * (a blank set 2 with a set 3 would silently renumber), and set count and reps are derived
	 * from them so everything that reads those two keeps working. Otherwise the older
	 * count-and-free-text shape is required.
	 */
	private static Prescription prescriptionOf(UpsertPlanExerciseRequest request) {
		List<String> entered = request.setReps() == null
				? List.of()
				: request.setReps().stream().map(value -> value == null ? "" : value.trim()).toList();

		if (entered.stream().allMatch(String::isEmpty)) {
			if (request.setCount() == null || request.reps() == null || request.reps().isBlank()) {
				throw new BadRequestException("En az Set 1'in tekrarını gir.");
			}
			// Drops and clusters belong to per-set targets; the older one-line shape has none.
			return new Prescription(request.setCount(), request.reps().trim(), null, null, null, null);
		}

		int filled = 0;
		while (filled < entered.size() && !entered.get(filled).isEmpty()) {
			filled++;
		}
		for (int index = filled; index < entered.size(); index++) {
			if (!entered.get(index).isEmpty()) {
				throw new BadRequestException(
						"Set " + (filled + 1) + " boş ama sonraki setler dolu; setleri baştan sırayla doldur.");
			}
		}
		List<String> sets = entered.subList(0, filled);
		if (sets.stream().anyMatch(value -> value.contains("|"))) {
			throw new BadRequestException("Tekrar alanında | karakteri kullanılamaz.");
		}
		// One kind per filled set; a blank or missing one is a working set. All working sets are stored as nothing.
		List<String> given = request.setTypes() == null ? List.of() : request.setTypes();
		List<String> kinds = new java.util.ArrayList<>(filled);
		for (int index = 0; index < filled; index++) {
			String kind = index < given.size() && given.get(index) != null ? given.get(index).trim().toUpperCase(java.util.Locale.ROOT) : "";
			kind = kind.isEmpty() ? "NORMAL" : kind;
			if (!SET_TYPES.contains(kind)) {
				throw new BadRequestException("Set " + (index + 1) + " için bilinmeyen set türü.");
			}
			kinds.add(kind);
		}
		String storedKinds = kinds.stream().allMatch("NORMAL"::equals) ? null : String.join("|", kinds);
		return new Prescription(filled, String.join("-", sets), String.join("|", sets), storedKinds,
				SetSystems.encodeDrops(kinds, request.drops()), SetSystems.encodeClusters(request.clusters(), filled));
	}

	private void deleteLogsForDays(List<UUID> dayIds) {
		if (!dayIds.isEmpty()) {
			workoutLogRepository.deleteAllByDayIdIn(dayIds);
			// Force the deletes out before the days themselves are removed in this same flush.
			workoutLogRepository.flush();
		}
	}

	private void deactivateOtherPlans(UUID memberId, UUID keepActiveId) {
		planRepository.findAllByMemberIdOrderByCreatedAtDesc(memberId).stream()
				.filter(other -> !other.getId().equals(keepActiveId))
				.forEach(other -> other.setActive(false));
	}

	TrainingPlan getPlanOrThrow(UUID planId) {
		return planRepository.findById(planId)
				.orElseThrow(() -> new NotFoundException("Plan bulunamadı: " + planId));
	}

	TrainingPlanDay getDayOrThrow(UUID dayId) {
		return dayRepository.findById(dayId)
				.orElseThrow(() -> new NotFoundException("Antrenman günü bulunamadı: " + dayId));
	}

	private TrainingPlanExercise getPlanExerciseOrThrow(UUID planExerciseId) {
		return planExerciseRepository.findById(planExerciseId)
				.orElseThrow(() -> new NotFoundException("Plan hareketi bulunamadı: " + planExerciseId));
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
