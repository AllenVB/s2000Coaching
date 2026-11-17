package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.PlanSnapshot;
import com.s2000coaching.repository.PlanSnapshotRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import tools.jackson.databind.json.JsonMapper;

class PlanHistoryServiceTest {

	private final PlanSnapshotRepository repository = mock(PlanSnapshotRepository.class);
	private final EntityManager entityManager = mock(EntityManager.class);
	@SuppressWarnings("unchecked")
	private final TypedQuery<UUID> query = mock(TypedQuery.class);
	private final UUID planId = UUID.randomUUID();
	private final UUID memberId = UUID.randomUUID();
	private final LocalDate today = LocalDate.of(2026, 11, 16);
	private PlanHistoryService service;

	@BeforeEach
	void setUp() {
		Clock clock = Clock.fixed(Instant.parse("2026-11-16T09:00:00Z"), ZoneId.of("Europe/Istanbul"));
		service = new PlanHistoryService(repository, entityManager, JsonMapper.builder().build(), clock);
		when(entityManager.createQuery(anyString(), eq(UUID.class))).thenReturn(query);
		when(query.setParameter(anyString(), any())).thenReturn(query);
		when(query.getResultList()).thenReturn(List.of(memberId));
	}

	@Test
	void shouldKeepTheDaysStateAndOverwriteItLaterTheSameDay() {
		when(repository.findByPlanIdAndTakenOn(planId, today)).thenReturn(Optional.empty());
		service.record("TRAINING", planId, "PPL", Map.of("name", "PPL", "days", 3));

		ArgumentCaptor<PlanSnapshot> saved = ArgumentCaptor.forClass(PlanSnapshot.class);
		verify(repository).save(saved.capture());
		PlanSnapshot first = saved.getValue();
		assertThat(first.getTakenOn()).isEqualTo(today);
		assertThat(first.getContent()).contains("\"days\":3");

		when(repository.findByPlanIdAndTakenOn(planId, today)).thenReturn(Optional.of(first));
		service.record("TRAINING", planId, "PPL v2", Map.of("name", "PPL v2", "days", 4));
		assertThat(first.getContent()).contains("\"days\":4");
		assertThat(first.getPlanName()).isEqualTo("PPL v2");
	}

	@Test
	void shouldDropTheOldestDaysBeyondTheLimit() {
		when(repository.findByPlanIdAndTakenOn(planId, today)).thenReturn(Optional.empty());
		List<PlanSnapshot> all = new ArrayList<>();
		for (int day = 0; day < PlanHistoryService.KEEP_PER_PLAN + 2; day += 1) {
			all.add(new PlanSnapshot(UUID.randomUUID(), "TRAINING", planId, memberId, today.minusDays(day)));
		}
		when(repository.findAllByPlanIdOrderByTakenOnDesc(planId)).thenReturn(all);

		service.record("TRAINING", planId, "PPL", Map.of());

		verify(repository).deleteAll(all.subList(PlanHistoryService.KEEP_PER_PLAN, all.size()));
	}

	@Test
	void shouldRefuseAnUnknownKind() {
		try {
			service.record("YOGA", planId, "x", Map.of());
		} catch (IllegalArgumentException expected) {
			verify(repository, never()).save(any());
			return;
		}
		throw new AssertionError("expected IllegalArgumentException");
	}

	@Test
	void shouldRecordATemplateWhoseMemberIsNull() {
		List<UUID> nullMember = new ArrayList<>();
		nullMember.add(null);
		when(query.getResultList()).thenReturn(nullMember);
		when(repository.findByPlanIdAndTakenOn(planId, today)).thenReturn(Optional.empty());

		service.record("TRAINING", planId, "PPL şablonu", Map.of("days", 3));

		ArgumentCaptor<PlanSnapshot> saved = ArgumentCaptor.forClass(PlanSnapshot.class);
		verify(repository).save(saved.capture());
		assertThat(saved.getValue().getMemberId()).isNull();
	}

	@Test
	void shouldNameARestoredPlanAfterItsDayAndKeepItShort() {
		assertThat(PlanRestoreService.restoredName("PPL Kasım", today)).isEqualTo("PPL Kasım · 16.11.2026");
		assertThat(PlanRestoreService.restoredName("x".repeat(120), today)).hasSize(120).endsWith(" · 16.11.2026");
	}
}
