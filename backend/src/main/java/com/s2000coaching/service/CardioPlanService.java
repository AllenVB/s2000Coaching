package com.s2000coaching.service;

import com.s2000coaching.domain.CardioPlan;
import com.s2000coaching.domain.CardioSession;
import com.s2000coaching.domain.Member;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.CardioPlanRepository;
import com.s2000coaching.web.dto.CardioPlanDtos;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cardio plans, the same shape as training and nutrition plans: templates copy onto members, and one plan per member
 * is active. A plan is saved whole (name, note and the ordered sessions), which is what the drag-and-drop editor sends.
 */
@Service
public class CardioPlanService implements MemberDataEraser {

	private final CardioPlanRepository repository;
	private final MemberService memberService;

	public CardioPlanService(CardioPlanRepository repository, MemberService memberService) {
		this.repository = repository;
		this.memberService = memberService;
	}

	@Transactional(readOnly = true)
	public List<CardioPlanDtos.Plan> listTemplates() {
		return repository.findAllByMemberIsNullOrderByNameAsc().stream().map(CardioPlanDtos.Plan::from).toList();
	}

	@Transactional
	public CardioPlanDtos.Plan createTemplate(String name) {
		CardioPlan plan = repository.save(new CardioPlan(UUID.randomUUID(), null, name.trim(), null, false, Instant.now()));
		return CardioPlanDtos.Plan.from(plan);
	}

	@Transactional(readOnly = true)
	public List<CardioPlanDtos.Plan> listForMember(UUID memberId) {
		memberService.requireMember(memberId);
		return repository.findAllByMemberIdOrderByCreatedAtDesc(memberId).stream().map(CardioPlanDtos.Plan::from)
				.toList();
	}

	@Transactional(readOnly = true)
	public Optional<CardioPlanDtos.Plan> findActivePlan(UUID memberId) {
		return repository.findByMemberIdAndActiveTrue(memberId).map(CardioPlanDtos.Plan::from);
	}

	/** A new plan for the member, empty or copied from a template, and made the active one. */
	@Transactional
	public CardioPlanDtos.Plan createForMember(UUID memberId, String name, UUID templateId) {
		Member member = memberService.requireMember(memberId);
		CardioPlan plan = repository.save(new CardioPlan(UUID.randomUUID(), member, name.trim(), null, true, Instant.now()));
		if (templateId != null) {
			CardioPlan template = getOrThrow(templateId);
			if (!template.isTemplate()) {
				throw new BadRequestException("Yalnızca şablonlar kopyalanabilir.");
			}
			plan.setNote(template.getNote());
			copySessions(plan, template);
		}
		plan.setNoticePending(true);
		repository.deactivateOthers(memberId, plan.getId());
		return CardioPlanDtos.Plan.from(plan);
	}

	/** Saves the plan as the editor shows it: name, note and the sessions in their order. */
	@Transactional
	public CardioPlanDtos.Plan update(UUID planId, CardioPlanDtos.UpsertPlan request) {
		CardioPlan plan = getOrThrow(planId);
		plan.setName(request.name().trim());
		plan.setNote(blankToNull(request.note()));
		plan.getSessions().clear();
		repository.flush();
		int order = 1;
		for (CardioPlanDtos.Session session : request.sessions()) {
			plan.getSessions().add(new CardioSession(UUID.randomUUID(), plan, order++, blankToNull(session.dayLabel()),
					session.activity().trim(), session.durationMinutes(), blankToNull(session.intensity()),
					blankToNull(session.target()), blankToNull(session.note())));
		}
		plan.setUpdatedAt(Instant.now());
		return CardioPlanDtos.Plan.from(plan);
	}

	/** The member's plan from now on; if it was not already, they are told once the coach is done with it. */
	@Transactional
	public CardioPlanDtos.Plan activate(UUID planId) {
		CardioPlan plan = getOrThrow(planId);
		boolean newToMember = !plan.isActive();
		CardioPlanDtos.Plan activated = reactivate(plan);
		if (newToMember) {
			plan.setNoticePending(true);
		}
		return activated;
	}

	/** Back to being the active plan after a restore put another beside it: nothing new for the member, so no notice. */
	@Transactional
	public void keepActive(UUID planId) {
		reactivate(getOrThrow(planId));
	}

	private CardioPlanDtos.Plan reactivate(CardioPlan plan) {
		if (plan.isTemplate()) {
			throw new BadRequestException("Şablonlar aktifleştirilemez; önce bir üyeye ata.");
		}
		plan.setActive(true);
		plan.setUpdatedAt(Instant.now());
		repository.deactivateOthers(plan.getMember().getId(), plan.getId());
		return CardioPlanDtos.Plan.from(plan);
	}

	@Transactional
	public void delete(UUID planId) {
		repository.delete(getOrThrow(planId));
	}

	/** An independent, active copy for each listed member (a template or another member's plan as the source). */
	@Transactional
	public int assignCopies(UUID sourcePlanId, List<UUID> memberIds) {
		CardioPlan source = getOrThrow(sourcePlanId);
		List<Member> members = memberIds.stream().distinct().map(memberService::requireMember).toList();
		int assigned = 0;
		for (Member member : members) {
			if (source.getMember() != null && source.getMember().getId().equals(member.getId())) {
				continue;
			}
			CardioPlan plan = repository.save(new CardioPlan(UUID.randomUUID(), member, source.getName(),
					source.getNote(), true, Instant.now()));
			copySessions(plan, source);
			plan.setNoticePending(true);
			repository.deactivateOthers(member.getId(), plan.getId());
			assigned++;
		}
		return assigned;
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAll(repository.findAllByMemberId(memberId));
	}

	private void copySessions(CardioPlan target, CardioPlan source) {
		for (CardioSession session : source.getSessions()) {
			target.getSessions().add(new CardioSession(UUID.randomUUID(), target, session.getDisplayOrder(),
					session.getDayLabel(), session.getActivity(), session.getDurationMinutes(), session.getIntensity(),
					session.getTarget(), session.getNote()));
		}
	}

	private CardioPlan getOrThrow(UUID planId) {
		return repository.findById(planId).orElseThrow(() -> new NotFoundException("Kardiyo planı bulunamadı."));
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
