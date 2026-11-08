package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MembershipRepository;
import com.s2000coaching.repository.ReminderLogRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RetentionNudgeServiceTest {

	private static final ZoneId ZONE = ZoneId.of("Europe/Istanbul");
	private static final LocalDate TODAY = LocalDate.parse("2026-11-20");

	private MemberRepository members;
	private WorkoutLogRepository workouts;
	private MembershipRepository memberships;
	private ReminderLogRepository reminderLog;
	private MemberNotificationService notifications;
	private PushService push;
	private Member member;
	private final UUID memberId = UUID.randomUUID();

	@BeforeEach
	void setUp() {
		members = mock(MemberRepository.class);
		workouts = mock(WorkoutLogRepository.class);
		memberships = mock(MembershipRepository.class);
		reminderLog = mock(ReminderLogRepository.class);
		notifications = mock(MemberNotificationService.class);
		push = mock(PushService.class);
		member = mock(Member.class);
		when(member.getId()).thenReturn(memberId);
		when(member.isRemindersEnabled()).thenReturn(true);
		when(member.hasHealthDataConsent()).thenReturn(true);
		when(member.getVerifiedAt()).thenReturn(Instant.parse("2026-08-01T09:00:00Z"));
		when(members.findAllByStatusOrderByCreatedAtDesc(MemberStatus.ACTIVE)).thenReturn(List.of(member));
		when(memberships.latestEndPerMember())
				.thenReturn(List.<Object[]>of(new Object[] { memberId, TODAY.plusDays(30) }));
	}

	private RetentionNudgeService service(boolean enabled) {
		Clock clock = Clock.fixed(TODAY.atTime(10, 30).atZone(ZONE).toInstant(), ZONE);
		return new RetentionNudgeService(members, workouts, memberships, reminderLog, notifications, push, clock, enabled);
	}

	private void lastWorkoutWas(LocalDate day) {
		when(workouts.latestPerformedOnPerMember()).thenReturn(List.<Object[]>of(new Object[] { memberId, day }));
	}

	@Test
	void shouldWriteANotificationAndRememberItWasSent() {
		lastWorkoutWas(TODAY.minusDays(9));

		assertThat(service(true).run()).isEqualTo(1);

		verify(notifications).record(eq(member), anyString(), eq("/uye/gunluk"));
		verify(reminderLog).save(any());
	}

	@Test
	void shouldNotSendTheSameNudgeTwice() {
		lastWorkoutWas(TODAY.minusDays(9));
		when(reminderLog.allSent()).thenReturn(
				List.<Object[]>of(new Object[] { memberId, "QUIET_WORKOUT_1", TODAY.minusDays(9).toString() }));

		assertThat(service(true).run()).isZero();

		verify(notifications, never()).record(any(), anyString(), anyString());
	}

	@Test
	void shouldTapThePhoneOnlyWhenPhoneNotificationsAreConfigured() {
		lastWorkoutWas(TODAY.minusDays(9));
		when(push.enabled()).thenReturn(true);

		service(true).run();

		verify(push).notify(eq(member), anyString(), anyString(), eq("/uye/gunluk"));
	}

	@Test
	void shouldDoNothingWhenSwitchedOff() {
		lastWorkoutWas(TODAY.minusDays(30));

		assertThat(service(false).run()).isZero();

		verify(notifications, never()).record(any(), anyString(), anyString());
	}
}
