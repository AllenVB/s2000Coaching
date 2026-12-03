package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.repository.DailyMoodRepository;
import com.s2000coaching.repository.MemberRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * An evening nudge for "Bugün nasılsın?", to keep a habit going rather than to start one: only for students who
 * answered at least once in the last week, have not answered today, and kept reminders on. Phone only (no entry in the
 * bell, which would fill up with one a day), at most once a day, and nothing at all for someone who never answered.
 */
@Service
public class MoodReminderService {

	private static final Logger log = LoggerFactory.getLogger(MoodReminderService.class);

	private final DailyMoodRepository moodRepository;
	private final MemberRepository memberRepository;
	private final PushService pushService;
	private final Clock clock;

	public MoodReminderService(DailyMoodRepository moodRepository, MemberRepository memberRepository,
			PushService pushService, Clock clock) {
		this.moodRepository = moodRepository;
		this.memberRepository = memberRepository;
		this.pushService = pushService;
		this.clock = clock;
	}

	/** Off unless app.mood-reminder.cron is set: "Bugün nasılsın?" was taken out of the member area. */
	@Scheduled(cron = "${app.mood-reminder.cron:-}", zone = "${app.time-zone:Europe/Istanbul}")
	public void runScheduled() {
		remind();
	}

	/** @return how many students' phones accepted it */
	@Transactional
	public int remind() {
		if (!pushService.enabled()) {
			return 0;
		}
		LocalDate today = LocalDate.now(clock);
		Set<java.util.UUID> habit = new HashSet<>(moodRepository.findMemberIdsAnsweredSince(today.minusDays(7)));
		habit.removeAll(moodRepository.findMemberIdsAnsweredSince(today));
		int sent = 0;
		for (Member member : memberRepository.findAllById(habit)) {
			if (member.getStatus() != MemberStatus.ACTIVE || !member.isRemindersEnabled() || !member.hasHealthDataConsent()) {
				continue;
			}
			if (pushService.notify(member, "Bugün nasılsın?", "Enerji, uyku, motivasyon: 10 saniye.", "/uye/planlarim")) {
				sent++;
			}
		}
		log.info("Günlük durum hatırlatması: {} öğrenciye gönderildi.", sent);
		return sent;
	}
}
