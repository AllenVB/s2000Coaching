package com.s2000coaching.service;

import com.s2000coaching.domain.CardioPlan;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.NutritionPlan;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.repository.CardioPlanRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.NutritionPlanRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.service.PlanNoticePlanner.Kind;
import com.s2000coaching.service.PlanNoticePlanner.Notice;
import com.s2000coaching.service.PlanNoticePlanner.Pending;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Tells a member that the coach gave them a new plan: in their notification list, and on the phone when that is on.
 * Assigning or activating a plan only marks it; this looks every minute for marked plans the coach has stopped
 * editing (see {@link PlanNoticePlanner}). Later edits are not announced here: "Öğrenciye bildir" is for those.
 */
@Service
public class PlanNoticeService {

	private static final Logger log = LoggerFactory.getLogger(PlanNoticeService.class);

	private final TrainingPlanRepository trainingPlans;
	private final NutritionPlanRepository nutritionPlans;
	private final CardioPlanRepository cardioPlans;
	private final MemberRepository members;
	private final MemberNotifier notifier;
	private final TransactionTemplate transaction;
	private final Duration quiet;
	private final Clock clock;

	public PlanNoticeService(TrainingPlanRepository trainingPlans, NutritionPlanRepository nutritionPlans,
			CardioPlanRepository cardioPlans, MemberRepository members, MemberNotifier notifier,
			PlatformTransactionManager transactionManager, @Value("${app.plan-notices.quiet:10m}") Duration quiet,
			Clock clock) {
		this.trainingPlans = trainingPlans;
		this.nutritionPlans = nutritionPlans;
		this.cardioPlans = cardioPlans;
		this.members = members;
		this.notifier = notifier;
		this.transaction = new TransactionTemplate(transactionManager);
		this.quiet = quiet;
		this.clock = clock;
	}

	@Scheduled(fixedDelayString = "${app.plan-notices.poll-ms:60000}", initialDelayString = "${app.plan-notices.initial-delay-ms:45000}")
	public void runScheduled() {
		sendDue(Instant.now(clock).minus(quiet));
	}

	/**
	 * Each member in their own transaction, the plans claimed and the notification written together: one that fails is
	 * rolled back and tried again next minute, and a second run cannot tell the same member twice.
	 *
	 * @param settledBefore plans changed after this are left for a later run
	 * @return how many members were told
	 */
	public int sendDue(Instant settledBefore) {
		List<Notice> due = transaction.execute(status -> PlanNoticePlanner.due(pending(), settledBefore));
		int told = 0;
		for (Notice notice : due == null ? List.<Notice>of() : due) {
			try {
				if (Boolean.TRUE.equals(transaction.execute(status -> tell(notice)))) {
					told++;
				}
			} catch (RuntimeException e) {
				log.warn("Yeni plan bildirimi gönderilemedi, bir dakika sonra yeniden denenecek: {}", e.getMessage());
			}
		}
		return told;
	}

	private boolean tell(Notice notice) {
		List<Kind> claimed = notice.plans().stream().filter(this::claim).map(Pending::kind).toList();
		if (claimed.isEmpty()) {
			return false;
		}
		Member member = members.findById(notice.memberId()).orElseThrow();
		notifier.plansReady(member, PlanNoticePlanner.title(claimed), PlanNoticePlanner.path(claimed));
		return true;
	}

	private boolean claim(Pending plan) {
		return switch (plan.kind()) {
			case TRAINING -> trainingPlans.claimNotice(plan.planId());
			case NUTRITION -> nutritionPlans.claimNotice(plan.planId());
			case CARDIO -> cardioPlans.claimNotice(plan.planId());
		} > 0;
	}

	/** Only a few rows at any time: a plan leaves this list as soon as its member is told. */
	private List<Pending> pending() {
		List<Pending> pending = new ArrayList<>();
		for (TrainingPlan plan : trainingPlans.findAllByNoticePendingTrueAndActiveTrueAndMemberIsNotNull()) {
			add(pending, Kind.TRAINING, plan.getMember(), plan.getId(), plan.getUpdatedAt(),
					plan.getDays().stream().anyMatch(day -> !day.getExercises().isEmpty()));
		}
		for (NutritionPlan plan : nutritionPlans.findAllByNoticePendingTrueAndActiveTrueAndMemberIsNotNull()) {
			add(pending, Kind.NUTRITION, plan.getMember(), plan.getId(), plan.getUpdatedAt(), isWritten(plan));
		}
		for (CardioPlan plan : cardioPlans.findAllByNoticePendingTrueAndActiveTrueAndMemberIsNotNull()) {
			add(pending, Kind.CARDIO, plan.getMember(), plan.getId(), plan.getUpdatedAt(), !plan.getSessions().isEmpty());
		}
		return pending;
	}

	/** Someone who has not completed their account yet hears about the plan once they have. */
	private static void add(List<Pending> pending, Kind kind, Member member, UUID planId, Instant updatedAt,
			boolean hasContent) {
		if (member.isActive()) {
			pending.add(new Pending(kind, planId, member.getId(), updatedAt, hasContent));
		}
	}

	/** A new nutrition plan starts from a list of foods without amounts; it says something once a target or an amount is in. */
	private static boolean isWritten(NutritionPlan plan) {
		return plan.getTargetCalories() != null || plan.getMeals().stream().flatMap(meal -> meal.getItems().stream())
				.anyMatch(item -> item.getAmount() != null && !item.getAmount().isBlank());
	}
}
