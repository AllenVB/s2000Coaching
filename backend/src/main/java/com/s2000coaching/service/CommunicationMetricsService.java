package com.s2000coaching.service;

import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.repository.CheckInRepository;
import com.s2000coaching.repository.DailyMoodRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MessageRepository;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Gathers what {@link CommunicationMetrics} needs in a handful of queries for the whole roster. */
@Service
public class CommunicationMetricsService {

	private final MemberRepository memberRepository;
	private final MessageRepository messageRepository;
	private final CheckInRepository checkInRepository;
	private final DailyMoodRepository dailyMoodRepository;
	private final Clock clock;

	public CommunicationMetricsService(MemberRepository memberRepository, MessageRepository messageRepository,
			CheckInRepository checkInRepository, DailyMoodRepository dailyMoodRepository, Clock clock) {
		this.memberRepository = memberRepository;
		this.messageRepository = messageRepository;
		this.checkInRepository = checkInRepository;
		this.dailyMoodRepository = dailyMoodRepository;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public CommunicationMetrics.Result load() {
		Instant now = Instant.now(clock);
		LocalDate today = LocalDate.now(clock);
		var active = memberRepository.findAllByStatusOrderByCreatedAtDesc(MemberStatus.ACTIVE).stream()
				.map(member -> new CommunicationMetrics.Student(member.getId(), member.getFullName()))
				.toList();
		var messages = messageRepository.findAllByCreatedAtAfterOrderByCreatedAtAsc(now.minus(Duration.ofDays(30)));
		var sent = messages.stream()
				.map(message -> new CommunicationMetrics.Sent(message.getMember().getId(), message.getSender(), message.getCreatedAt()))
				.toList();
		Map<UUID, Instant> lastMessageAt = new HashMap<>();
		for (Object[] row : messageRepository.lastMessageAtPerMember()) {
			lastMessageAt.put((UUID) row[0], (Instant) row[1]);
		}
		// The last finished week: the one a weekly check-in should already be in for.
		LocalDate lastWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(1);
		return CommunicationMetrics.compute(active, sent, lastMessageAt, lastWeek,
				new HashSet<>(checkInRepository.findMemberIdsByWeekStart(lastWeek)),
				new HashSet<>(dailyMoodRepository.findMemberIdsAnsweredSince(today.minusDays(6))),
				MessageService.replyStats(messages, now), now);
	}
}
