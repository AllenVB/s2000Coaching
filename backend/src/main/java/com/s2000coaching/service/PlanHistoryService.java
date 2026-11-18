package com.s2000coaching.service;

import com.s2000coaching.domain.PlanSnapshot;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.PlanSnapshotRepository;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

/**
 * Plan history. Every change to a plan returns the whole plan; that answer is kept as the plan's state for the day,
 * overwritten by later changes the same day. So the coach can look back at what a member was given on any day the plan
 * changed, without the editors having to know about it (see PlanSnapshotAdvice). The last {@value #KEEP_PER_PLAN}
 * changed days of each plan are kept.
 */
@Service
public class PlanHistoryService implements MemberDataEraser {

	static final int KEEP_PER_PLAN = 90;

	private static final Map<String, String> ENTITIES = Map.of("TRAINING", "TrainingPlan", "NUTRITION", "NutritionPlan",
			"CARDIO", "CardioPlan");

	private final PlanSnapshotRepository repository;
	private final EntityManager entityManager;
	private final ObjectMapper objectMapper;
	private final Clock clock;

	public PlanHistoryService(PlanSnapshotRepository repository, EntityManager entityManager, ObjectMapper objectMapper,
			Clock clock) {
		this.repository = repository;
		this.entityManager = entityManager;
		this.objectMapper = objectMapper;
		this.clock = clock;
	}

	public record Entry(UUID id, LocalDate takenOn, java.time.Instant updatedAt, String name) {
	}

	public record Snapshot(UUID id, String kind, UUID planId, LocalDate takenOn, String name,
			tools.jackson.databind.JsonNode content) {
	}

	@Transactional
	public void record(String kind, UUID planId, String name, Object plan) {
		String entity = ENTITIES.get(kind);
		if (entity == null) {
			throw new IllegalArgumentException("Unknown plan kind " + kind);
		}
		LocalDate today = LocalDate.now(clock);
		PlanSnapshot snapshot = repository.findByPlanIdAndTakenOn(planId, today)
				.orElseGet(() -> new PlanSnapshot(UUID.randomUUID(), kind, planId, memberOf(entity, planId), today));
		snapshot.capture(name, objectMapper.writeValueAsString(plan), clock.instant());
		repository.save(snapshot);
		List<PlanSnapshot> all = repository.findAllByPlanIdOrderByTakenOnDesc(planId);
		if (all.size() > KEEP_PER_PLAN) {
			repository.deleteAll(all.subList(KEEP_PER_PLAN, all.size()));
		}
	}

	@Transactional(readOnly = true)
	public List<Entry> history(UUID planId) {
		return repository.findAllByPlanIdOrderByTakenOnDesc(planId).stream()
				.map(snapshot -> new Entry(snapshot.getId(), snapshot.getTakenOn(), snapshot.getUpdatedAt(), snapshot.getPlanName()))
				.toList();
	}

	@Transactional(readOnly = true)
	public Snapshot get(UUID snapshotId) {
		PlanSnapshot snapshot = repository.findById(snapshotId)
				.orElseThrow(() -> new NotFoundException("Plan geçmişi bulunamadı."));
		return new Snapshot(snapshot.getId(), snapshot.getKind(), snapshot.getPlanId(), snapshot.getTakenOn(),
				snapshot.getPlanName(), objectMapper.readTree(snapshot.getContent()));
	}

	/**
	 * "Öğrenciye bildir": the plan's latest state against the last day before it, written for the member. With no
	 * earlier day the plan reads as new; with no history at all, a short nudge to look at it.
	 */
	@Transactional(readOnly = true)
	public String changeSummary(UUID planId) {
		List<PlanSnapshot> days = repository.findAllByPlanIdOrderByTakenOnDesc(planId);
		if (days.isEmpty()) {
			return "Planını gözden geçirdim. Planlarım'dan bakabilirsin; sorun olursa yaz.";
		}
		PlanSnapshot current = days.getFirst();
		PlanSnapshot before = days.size() > 1 ? days.get(1) : null;
		return PlanChangeSummary.describe(current.getKind(), before == null ? null : objectMapper.readTree(before.getContent()),
				objectMapper.readTree(current.getContent()));
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}

	/** The member the plan belongs to; null for a template. */
	private UUID memberOf(String entity, UUID planId) {
		// A template's row holds a null member: a list (not findFirst, which refuses null elements) keeps it.
		List<UUID> rows = entityManager
				.createQuery("select m.id from " + entity + " p left join p.member m where p.id = :id", UUID.class)
				.setParameter("id", planId)
				.getResultList();
		return rows.isEmpty() ? null : rows.getFirst();
	}
}
