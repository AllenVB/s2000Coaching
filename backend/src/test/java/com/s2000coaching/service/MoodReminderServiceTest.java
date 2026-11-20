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
import com.s2000coaching.repository.DailyMoodRepository;
import com.s2000coaching.repository.MemberRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MoodReminderServiceTest {

	private static final ZoneId ISTANBUL = ZoneId.of("Europe/Istanbul");
	private static final LocalDate TODAY = LocalDate.of(2026, 11, 20);

	private final DailyMoodRepository moods = mock(DailyMoodRepository.class);
	private final MemberRepository members = mock(MemberRepository.class);
	private final PushService push = mock(PushService.class);
	private final MoodReminderService service = new MoodReminderService(moods, members, push,
			Clock.fixed(TODAY.atTime(20, 0).atZone(ISTANBUL).toInstant(), ISTANBUL));

	private static Member member(String name, boolean consent, boolean reminders) {
		Member member = new Member(UUID.randomUUID(), name + "@example.com", name, "+905551112233", 170,
				new BigDecimal("70"), null, MemberStatus.ACTIVE, Instant.parse("2026-01-01T00:00:00Z"));
		if (consent) member.grantHealthDataConsent(Instant.parse("2026-01-02T00:00:00Z"));
		if (!reminders) org.springframework.test.util.ReflectionTestUtils.setField(member, "remindersEnabled", false);
		return member;
	}

	@Test
	void nudgesOnlyThoseWithTheHabitWhoHaveNotAnsweredTodayAndWantReminders() {
		Member habit = member("Ayşe", true, true);
		Member answeredToday = member("Ali", true, true);
		Member noReminders = member("Can", true, false);
		when(push.enabled()).thenReturn(true);
		when(moods.findMemberIdsAnsweredSince(TODAY.minusDays(7)))
				.thenReturn(List.of(habit.getId(), answeredToday.getId(), noReminders.getId()));
		when(moods.findMemberIdsAnsweredSince(TODAY)).thenReturn(List.of(answeredToday.getId()));
		when(members.findAllById(Set.of(habit.getId(), noReminders.getId()))).thenReturn(List.of(habit, noReminders));
		when(push.notify(eq(habit), anyString(), anyString(), anyString())).thenReturn(true);

		assertThat(service.remind()).isEqualTo(1);
		verify(push).notify(habit, "Bugün nasılsın?", "Enerji, uyku, motivasyon: 10 saniye.", "/uye/planlarim");
		verify(push, never()).notify(eq(noReminders), anyString(), anyString(), anyString());
		verify(push, never()).notify(eq(answeredToday), anyString(), anyString(), anyString());
	}

	@Test
	void doesNothingWhenNotificationsAreOff() {
		when(push.enabled()).thenReturn(false);
		assertThat(service.remind()).isZero();
		verify(push, never()).notify(any(), anyString(), anyString(), anyString());
	}
}
