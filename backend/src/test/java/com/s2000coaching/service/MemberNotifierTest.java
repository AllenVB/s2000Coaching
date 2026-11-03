package com.s2000coaching.service;

import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.verify;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MemberNotifierTest {

	@Mock
	private MemberNotificationService notifications;

	private MemberNotifier notifier;
	private Member member;

	@BeforeEach
	void setUp() {
		notifier = new MemberNotifier(notifications);
		member = new Member(UUID.randomUUID(), "a@example.com", "Ahmet Yılmaz", "", 180, new BigDecimal("80"), "x",
				MemberStatus.ACTIVE, Instant.now());
	}

	@Test
	void shouldTellTheMemberThereIsAnAnswerWithoutQuotingIt() {
		notifier.coachReplied(member, "mesajınıza", "/uye/mesajlar");

		verify(notifications).record(same(member), contains("mesajınıza"), eq("/uye/mesajlar"));
	}

	/**
	 * The reminder switch is about e-mail, which this no longer sends: the member's own channel is
	 * where their coach's answers appear, so turning reminder mail off must not hide them.
	 */
	@Test
	void shouldStillNotifyInTheAppWhenReminderMailIsOff() {
		member.setRemindersEnabled(false);

		notifier.coachReplied(member, "form videonuza", "/uye/mesajlar?sekme=form");

		verify(notifications).record(same(member), contains("form videonuza"),
				eq("/uye/mesajlar?sekme=form"));
	}
}
