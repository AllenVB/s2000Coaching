package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberActivity;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MemberActivityRepository;
import com.s2000coaching.web.dto.ActivityResponse;
import com.s2000coaching.web.dto.ImportStepsRequest;
import com.s2000coaching.web.dto.UpsertActivityRequest;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Daily steps and cardio. The member writes it; the coach reads it. */
@Service
public class MemberActivityService implements MemberDataEraser {

	private final MemberActivityRepository activityRepository;
	private final MemberService memberService;

	public MemberActivityService(MemberActivityRepository activityRepository, MemberService memberService) {
		this.activityRepository = activityRepository;
		this.memberService = memberService;
	}

	@Transactional(readOnly = true)
	public List<ActivityResponse> listForMember(UUID memberId) {
		return activityRepository.findAllByMemberIdOrderByPerformedOnDesc(memberId).stream()
				.map(ActivityResponse::from)
				.toList();
	}

	@Transactional(readOnly = true)
	public List<ActivityResponse> listForMemberAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		return listForMember(memberId);
	}

	/** Replaces an existing entry for the same date, so correcting a day does not add a second row. */
	@Transactional
	public ActivityResponse save(Member member, UpsertActivityRequest request) {
		if (!member.hasHealthDataConsent()) {
			throw new BadRequestException(
					"Adım ve kardiyo girebilmek için sağlık verisi işleme onayını vermen gerekiyor.");
		}
		if (request.steps() == null && request.cardioMinutes() == null) {
			throw new BadRequestException("Adım sayısı ya da kardiyo süresinden en az birini yaz.");
		}
		Instant now = Instant.now();
		MemberActivity activity = activityRepository
				.findByMemberIdAndPerformedOn(member.getId(), request.performedOn())
				.orElseGet(() -> activityRepository
						.save(new MemberActivity(UUID.randomUUID(), member, request.performedOn(), now)));
		activity.record(request.steps(), request.cardioMinutes(), now);
		return ActivityResponse.from(activity);
	}

	/** How far back the phone's step counts are taken: the last month, which covers a phone left unopened for weeks. */
	static final int IMPORT_DAYS_BACK = 31;

	/**
	 * Steps read from the phone's health app (Apple Health, Health Connect), a day each. Only the step count of each day
	 * is written: cardio minutes the member typed stay as they are. A day the phone counted nothing (0) is skipped, so
	 * it never wipes out steps the member wrote in by hand.
	 *
	 * @return how many days changed
	 */
	@Transactional
	public int importSteps(Member member, List<ImportStepsRequest.Day> days) {
		if (!member.hasHealthDataConsent()) {
			throw new BadRequestException(
					"Adımlarını aktarabilmek için sağlık verisi işleme onayını vermen gerekiyor.");
		}
		if (days == null || days.size() > IMPORT_DAYS_BACK + 1) {
			throw new BadRequestException("En fazla %d günün adımı aktarılabilir.".formatted(IMPORT_DAYS_BACK + 1));
		}
		java.time.LocalDate today = java.time.LocalDate.now(java.time.ZoneId.of("Europe/Istanbul"));
		Instant now = Instant.now();
		int changed = 0;
		for (ImportStepsRequest.Day day : days) {
			// A phone in another time zone can be a day ahead of Istanbul; one day of leeway.
			if (day.date().isAfter(today.plusDays(1)) || day.date().isBefore(today.minusDays(IMPORT_DAYS_BACK))) {
				continue;
			}
			if (day.steps() <= 0) {
				continue;
			}
			MemberActivity activity = activityRepository.findByMemberIdAndPerformedOn(member.getId(), day.date())
					.orElse(null);
			if (activity == null) {
				activity = activityRepository.save(new MemberActivity(UUID.randomUUID(), member, day.date(), now));
			} else if (activity.getSteps() != null && activity.getSteps() == day.steps()) {
				continue;
			}
			activity.record(day.steps(), activity.getCardioMinutes(), now);
			changed++;
		}
		return changed;
	}

	@Transactional
	public void deleteOwn(Member member, UUID activityId) {
		MemberActivity activity = activityRepository.findById(activityId)
				.orElseThrow(() -> new NotFoundException("Kayıt bulunamadı."));
		if (!activity.getMember().getId().equals(member.getId())) {
			throw new NotFoundException("Kayıt bulunamadı.");
		}
		activityRepository.delete(activity);
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		activityRepository.deleteAllByMemberId(memberId);
	}
}
