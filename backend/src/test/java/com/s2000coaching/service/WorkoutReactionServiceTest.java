package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.WorkoutLogRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class WorkoutReactionServiceTest {

	private final WorkoutLogRepository repository = mock(WorkoutLogRepository.class);
	private final MemberNotifier notifier = mock(MemberNotifier.class);
	private final WorkoutReactionService service = new WorkoutReactionService(repository, notifier);
	private final Member member = new Member(UUID.randomUUID(), "a@e.com", "Ayşe", "+905551112233", 168, new BigDecimal("62"),
			"x", MemberStatus.ACTIVE, Instant.now());
	private final WorkoutLog log = new WorkoutLog(UUID.randomUUID(), member,
			new TrainingPlanDay(UUID.randomUUID(), new TrainingPlan(UUID.randomUUID(), member, "PPL", null, true, Instant.now()), 1, "Push", null),
			LocalDate.now(), Instant.now());

	@Test
	void shouldReactCommentNotifyOnceAndTakeItBack() {
		when(repository.findById(log.getId())).thenReturn(Optional.of(log));

		var first = service.react(log.getId(), "🔥", " Squat'ta derinlik iyi ");
		assertThat(first.coachReaction()).isEqualTo("🔥");
		assertThat(first.coachComment()).isEqualTo("Squat'ta derinlik iyi");
		assertThat(first.coachReactedAt()).isNotNull();
		verify(notifier).coachReactedToWorkout(member, "Push", "🔥", true);

		service.react(log.getId(), "🔥", "Squat'ta derinlik iyi");
		verify(notifier, times(1)).coachReactedToWorkout(any(), anyString(), anyString(), anyBoolean());

		var cleared = service.react(log.getId(), null, "  ");
		assertThat(cleared.coachReaction()).isNull();
		assertThat(cleared.coachReactedAt()).isNull();
	}

	@Test
	void shouldRefuseUnknownReactionsAndLongComments() {
		when(repository.findById(log.getId())).thenReturn(Optional.of(log));
		assertThatThrownBy(() -> service.react(log.getId(), "💩", null)).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.react(log.getId(), null, "x".repeat(301))).isInstanceOf(BadRequestException.class);
		verify(notifier, never()).coachReactedToWorkout(any(), anyString(), any(), anyBoolean());
	}
}
