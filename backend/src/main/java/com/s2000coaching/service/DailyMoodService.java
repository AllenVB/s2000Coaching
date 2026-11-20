package com.s2000coaching.service;

import com.s2000coaching.domain.DailyMood;
import com.s2000coaching.domain.Member;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.DailyMoodRepository;
import com.s2000coaching.web.dto.DailyMoodResponse;
import com.s2000coaching.web.dto.SaveDailyMoodRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.ArrayList;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** "Bugün nasılsın": the member answers once a day, the coach sees the trend. */
@Service
public class DailyMoodService implements MemberDataEraser {

	/** How far back the member's and the coach's views go. */
	static final int HISTORY_DAYS = 30;

	private final DailyMoodRepository repository;
	private final MemberService memberService;
	private final Clock clock;

	public DailyMoodService(DailyMoodRepository repository, MemberService memberService, Clock clock) {
		this.repository = repository;
		this.memberService = memberService;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public List<DailyMoodResponse> recent(UUID memberId) {
		LocalDate from = LocalDate.now(clock).minusDays(HISTORY_DAYS - 1);
		return repository.findAllByMemberIdAndDayGreaterThanEqualOrderByDayAsc(memberId, from).stream()
				.map(DailyMoodResponse::from)
				.toList();
	}

	/** Every answer ever given, oldest first: for the member's data export. */
	@Transactional(readOnly = true)
	public List<DailyMoodResponse> allOf(UUID memberId) {
		return repository.findAllByMemberIdOrderByDayAsc(memberId).stream().map(DailyMoodResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public List<DailyMoodResponse> recentAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		return recent(memberId);
	}

	/** Today's answer; sent again the same day, it replaces the earlier one. */
	@Transactional
	public DailyMoodResponse saveToday(Member member, SaveDailyMoodRequest request) {
		if (!member.hasHealthDataConsent()) {
			throw new BadRequestException("Günlük durumunu kaydedebilmek için sağlık verisi işleme onayını vermen gerekiyor.");
		}
		LocalDate today = LocalDate.now(clock);
		Instant now = Instant.now(clock);
		DailyMood mood = repository.findByMemberIdAndDay(member.getId(), today)
				.orElseGet(() -> repository.save(new DailyMood(UUID.randomUUID(), member, today, now)));
		mood.fill(request.energy(), request.sleep(), request.motivation(), now);
		return DailyMoodResponse.from(mood);
	}

	/** For the attention list: what the last two weeks say about each member, in one query for everyone. */
	@Transactional(readOnly = true)
	public Map<UUID, AttentionScorer.Reason> attentionReasons(LocalDate today) {
		Map<UUID, List<MoodTrend.Entry>> byMember = new HashMap<>();
		for (Object[] row : repository.recentForAll(today.minusDays(13))) {
			byMember.computeIfAbsent((UUID) row[0], id -> new ArrayList<>())
					.add(new MoodTrend.Entry((LocalDate) row[1], (Integer) row[2], (Integer) row[3], (Integer) row[4]));
		}
		Map<UUID, AttentionScorer.Reason> reasons = new HashMap<>();
		byMember.forEach((id, entries) -> {
			AttentionScorer.Reason reason = MoodTrend.reason(entries, today);
			if (reason != null) {
				reasons.put(id, reason);
			}
		});
		return reasons;
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}
}
