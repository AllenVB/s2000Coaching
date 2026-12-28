package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.SetLog;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.SessionTopWeight;
import com.s2000coaching.repository.SetLogRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.WorkoutLogResponse;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The member's side of training: read the active plan, record what was actually lifted. */
@Service
public class WorkoutLogService {

	private final WorkoutLogRepository workoutLogRepository;
	private final SetLogRepository setLogRepository;
	private final TrainingPlanRepository planRepository;
	private final TrainingPlanService trainingPlanService;
	private final ExerciseRecordService exerciseRecordService;

	public WorkoutLogService(WorkoutLogRepository workoutLogRepository,
			SetLogRepository setLogRepository,
			TrainingPlanRepository planRepository,
			TrainingPlanService trainingPlanService,
			ExerciseRecordService exerciseRecordService) {
		this.workoutLogRepository = workoutLogRepository;
		this.setLogRepository = setLogRepository;
		this.planRepository = planRepository;
		this.trainingPlanService = trainingPlanService;
		this.exerciseRecordService = exerciseRecordService;
	}

	/**
	 * The member's active plan with their sessions attached: the latest per day, so each
	 * exercise can show what they did last time next to what is prescribed, and the weight of
	 * every session for the "Antrenman 1–10" strip.
	 */
	@Transactional(readOnly = true)
	public Optional<TrainingPlanResponse> findActivePlan(UUID memberId) {
		return planRepository.findByMemberIdAndActiveTrue(memberId).map(plan -> withSessions(memberId, plan));
	}

	/** The programmes the member wrote themself, newest first, each with sessions attached like the active plan. */
	@Transactional(readOnly = true)
	public List<TrainingPlanResponse> listOwnPlans(UUID memberId) {
		return planRepository.findAllByMemberIdAndCreatedByMemberOrderByCreatedAtDesc(memberId, true).stream()
				.map(plan -> withSessions(memberId, plan))
				.toList();
	}

	private TrainingPlanResponse withSessions(UUID memberId, TrainingPlan plan) {
		List<UUID> dayIds = plan.getDays().stream().map(TrainingPlanDay::getId).toList();
		List<UUID> exerciseIds = plan.getDays().stream()
				.flatMap(day -> day.getExercises().stream())
				.map(TrainingPlanExercise::getId)
				.toList();
		// Two queries however many sessions there are; a query per session is what a long-time
		// member would otherwise pay on every visit.
		Map<UUID, WorkoutLog> latestByDay = new HashMap<>();
		if (!dayIds.isEmpty()) {
			workoutLogRepository.findLatestPerDay(memberId, dayIds)
					.forEach(log -> latestByDay.put(log.getDay().getId(), log));
		}
		List<SessionTopWeight> sessions = exerciseIds.isEmpty()
				? List.of()
				: setLogRepository.topWeightPerSession(memberId, exerciseIds);
		return TrainingPlanMapper.toMemberResponse(plan, latestByDay,
				TrainingPlanMapper.weightHistories(sessions));
	}

	@Transactional(readOnly = true)
	public List<WorkoutLogResponse> listLogs(UUID memberId) {
		return workoutLogRepository.findAllByMemberIdOrderByPerformedOnDesc(memberId).stream()
				.map(WorkoutLogResponse::from)
				.toList();
	}

	/**
	 * Saves a whole session. Re-saving the same day and date replaces its sets rather than
	 * appending, which is what correcting a typo mid-workout should do.
	 */
	@Transactional
	public WorkoutLogResponse save(Member member, SaveWorkoutLogRequest request) {
		TrainingPlanDay day = trainingPlanService.getDayOrThrow(request.dayId());
		TrainingPlan plan = day.getPlan();
		if (plan.getMember() == null || !plan.getMember().getId().equals(member.getId())) {
			// Same answer as a missing day, so plan ids cannot be probed across members.
			throw new NotFoundException("Antrenman günü bulunamadı: " + request.dayId());
		}

		Map<UUID, TrainingPlanExercise> allowed = new HashMap<>();
		day.getExercises().forEach(exercise -> allowed.put(exercise.getId(), exercise));

		Instant now = Instant.now();
		WorkoutLog log = workoutLogRepository
				.findByMemberIdAndDayIdAndPerformedOn(member.getId(), day.getId(), request.performedOn())
				.orElseGet(() -> workoutLogRepository.save(
						new WorkoutLog(UUID.randomUUID(), member, day, request.performedOn(), now)));

		log.setNote(blankToNull(request.note()));
		log.setUpdatedAt(now);
		log.getSets().clear();

		for (SaveWorkoutLogRequest.SetEntry entry : request.sets()) {
			TrainingPlanExercise planExercise = allowed.get(entry.planExerciseId());
			if (planExercise == null) {
				throw new BadRequestException("Bu harekete ait set bu antrenman gününde yok.");
			}
			SetLog set = new SetLog(UUID.randomUUID(), log, planExercise, entry.setNumber(), entry.reps(),
					entry.weightKg());
			set.setRpe(entry.rpe());
			log.getSets().add(set);
		}
		exerciseRecordService.sync(log);

		return WorkoutLogResponse.from(log);
	}

	@Transactional
	public void deleteOwn(Member member, UUID workoutLogId) {
		WorkoutLog log = workoutLogRepository.findById(workoutLogId)
				.orElseThrow(() -> new NotFoundException("Antrenman kaydı bulunamadı: " + workoutLogId));
		if (!log.getMember().getId().equals(member.getId())) {
			throw new NotFoundException("Antrenman kaydı bulunamadı: " + workoutLogId);
		}
		exerciseRecordService.forget(log.getId());
		workoutLogRepository.delete(log);
	}

	/** Coach-side read of a member's sessions. */
	@Transactional(readOnly = true)
	public List<WorkoutLogResponse> listLogsAsCoach(UUID memberId) {
		return listLogs(memberId);
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
