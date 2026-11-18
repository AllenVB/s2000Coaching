package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Message;
import com.s2000coaching.domain.MessageSender;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ReplyStatsTest {

	private static final Instant NOW = Instant.parse("2026-11-18T12:00:00Z");

	private static Member member(String name) {
		return new Member(UUID.randomUUID(), name + "@e.com", name, "+905551112233", 170, new BigDecimal("70"), "x",
				MemberStatus.ACTIVE, NOW);
	}

	private static Message message(Member member, MessageSender sender, String at) {
		return new Message(UUID.randomUUID(), member, sender, "x", Instant.parse(at));
	}

	@Test
	void shouldTimeFromTheFirstUnansweredMessageToTheCoachsNextOne() {
		Member ali = member("Ali");
		Member veli = member("Veli");
		Member can = member("Can");
		var stats = MessageService.replyStats(List.of(
				message(ali, MessageSender.MEMBER, "2026-11-17T08:00:00Z"),
				message(ali, MessageSender.MEMBER, "2026-11-17T09:00:00Z"),
				message(ali, MessageSender.COACH, "2026-11-17T10:00:00Z"),
				message(veli, MessageSender.COACH, "2026-11-17T10:30:00Z"),
				message(veli, MessageSender.MEMBER, "2026-11-17T11:00:00Z"),
				message(veli, MessageSender.COACH, "2026-11-17T11:30:00Z"),
				message(can, MessageSender.MEMBER, "2026-11-16T09:00:00Z")), NOW);

		assertThat(stats.replies()).isEqualTo(2);
		assertThat(stats.averageMinutes()).isEqualTo(75);
		assertThat(stats.waitingOver24h()).isEqualTo(1);
	}

	@Test
	void shouldHaveNoAverageWithoutReplies() {
		assertThat(MessageService.replyStats(List.of(), NOW).averageMinutes()).isNull();
	}
}
