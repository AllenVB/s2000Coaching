package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.ReminderLog;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MembershipRepository;
import com.s2000coaching.repository.ReminderLogRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.service.RetentionPlanner.Nudge;
import java.sql.Date;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Once a day, tells paying members who have gone quiet that the coach has noticed, and offers last month's summary at
 * the start of a month. It writes into the member's notification channel, which works with or without a mail server,
 * and also taps the phone when notifications are on. See {@link RetentionPlanner} for the rules.
 */
@Service
public class RetentionNudgeService {

	private static final Logger log = LoggerFactory.getLogger(RetentionNudgeService.class);

	private final MemberRepository memberRepository;
	private final WorkoutLogRepository workoutLogRepository;
	private final MembershipRepository membershipRepository;
	private final ReminderLogRepository reminderLogRepository;
	private final MemberNotificationService notifications;
	private final PushService pushService;
	private final Clock clock;
	private final boolean enabled;

	public RetentionNudgeService(MemberRepository memberRepository, WorkoutLogRepository workoutLogRepository,
			MembershipRepository membershipRepository, ReminderLogRepository reminderLogRepository,
			MemberNotificationService notifications, PushService pushService, Clock clock,
			@Value("${app.retention.enabled:true}") boolean enabled) {
		this.memberRepository = memberRepository;
		this.workoutLogRepository = workoutLogRepository;
		this.membershipRepository = membershipRepository;
		this.reminderLogRepository = reminderLogRepository;
		this.notifications = notifications;
		this.pushService = pushService;
		this.clock = clock;
		this.enabled = enabled;
	}

	@Scheduled(cron = "${app.retention.cron:0 30 10 * * *}", zone = "${app.time-zone:Europe/Istanbul}")
	public void runScheduled() {
		run();
	}

	/** @return how many nudges were written */
	@Transactional
	public int run() {
		if (!enabled) {
			return 0;
		}
		LocalDate today = LocalDate.now(clock);
		ZoneId zone = clock.getZone();
		Map<UUID, LocalDate> lastWorkout = dates(workoutLogRepository.latestPerformedOnPerMember());
		Map<UUID, LocalDate> membershipEnd = dates(membershipRepository.latestEndPerMember());
		Set<String> alreadySent = new HashSet<>();
		for (Object[] row : reminderLogRepository.allSent()) {
			alreadySent.add(row[0] + "|" + row[1] + "|" + row[2]);
		}

		int written = 0;
		for (Member member : memberRepository.findAllByStatusOrderByCreatedAtDesc(MemberStatus.ACTIVE)) {
			LocalDate joined = (member.getVerifiedAt() != null ? member.getVerifiedAt() : member.getCreatedAt())
					.atZone(zone).toLocalDate();
			List<Nudge> due = RetentionPlanner.plan(new RetentionPlanner.Signals(member.isRemindersEnabled(),
					member.hasHealthDataConsent(), joined, lastWorkout.get(member.getId()),
					membershipEnd.get(member.getId())), today);
			for (Nudge nudge : due) {
				String key = member.getId() + "|" + nudge.kind() + "|" + nudge.occasion();
				if (alreadySent.contains(key)) {
					continue;
				}
				notifications.record(member, nudge.title(), nudge.path());
				if (pushService.enabled()) {
					pushService.notify(member, nudge.title(), "Ayrıntılar için uygulamayı aç.", nudge.path());
				}
				reminderLogRepository.save(new ReminderLog(UUID.randomUUID(), member, nudge.kind(), nudge.occasion(),
						Instant.now(clock)));
				alreadySent.add(key);
				written++;
			}
		}
		log.info("Tutma bildirimleri: {} yazıldı.", written);
		return written;
	}

	private static Map<UUID, LocalDate> dates(List<Object[]> rows) {
		Map<UUID, LocalDate> map = new HashMap<>();
		for (Object[] row : rows) {
			Object value = row[1];
			if (value != null) {
				map.put((UUID) row[0], value instanceof Date date ? date.toLocalDate() : (LocalDate) value);
			}
		}
		return map;
	}
}
