package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.PlanSnapshotRepository;
import com.s2000coaching.web.dto.CardioPlanDtos;
import com.s2000coaching.web.dto.MemberNotificationResponse;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertExerciseRequest;
import com.s2000coaching.web.dto.UpsertNutritionPlanRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;

/** Against the real schema: what the coach does with plans, and what the member finds in their notifications. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
// The minute-by-minute run stays out of the way; the test runs it itself.
@TestPropertySource(properties = "app.plan-notices.initial-delay-ms=86400000")
class PlanNoticeIntegrationTest {

	@Autowired
	private PlanNoticeService noticeService;
	@Autowired
	private TrainingPlanService trainingPlanService;
	@Autowired
	private NutritionPlanService nutritionPlanService;
	@Autowired
	private CardioPlanService cardioPlanService;
	@Autowired
	private PlanRestoreService restoreService;
	@Autowired
	private PlanHistoryService historyService;
	@Autowired
	private PlanSnapshotRepository snapshots;
	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private MemberNotificationService notifications;
	@Autowired
	private MemberRepository memberRepository;

	private Member newMember(MemberStatus status) {
		Member member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Plan Üye", "", 180,
				new BigDecimal("80.00"), "yok", status, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		return memberRepository.save(member);
	}

	private TrainingPlanResponse emptyPlan(Member member, String name) {
		return trainingPlanService.createForMember(member.getId(), new UpsertTrainingPlanRequest(name, null), null, false);
	}

	private TrainingPlanResponse writtenPlan(Member member, String name) {
		TrainingPlanResponse plan = emptyPlan(member, name);
		var exercise = exerciseService.create(new UpsertExerciseRequest("Hareket " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, null));
		return trainingPlanService.addExercise(plan.days().get(0).id(),
				new UpsertPlanExerciseRequest(exercise.id(), null, null, null, List.of("8-10"), null, null, null));
	}

	/** As if the coach had been away from every plan for long enough. */
	private void coachIsDone() {
		noticeService.sendDue(Instant.now().plusSeconds(1));
	}

	private List<String> told(Member member) {
		return notifications.list(member.getId()).stream().map(MemberNotificationResponse::title).toList();
	}

	@Test
	void shouldTellTheMemberOnceAfterTheCoachStopsEditing() {
		Member member = newMember(MemberStatus.ACTIVE);
		writtenPlan(member, "PPL");

		noticeService.sendDue(Instant.now().minusSeconds(600));
		assertThat(told(member)).isEmpty();

		coachIsDone();
		coachIsDone();
		assertThat(told(member)).containsExactly("Koçun yeni antrenman planını hazırladı");
	}

	@Test
	void shouldNameEveryNewPlanInOneNotification() {
		Member member = newMember(MemberStatus.ACTIVE);
		writtenPlan(member, "PPL");
		nutritionPlanService.createForMember(member.getId(), new UpsertNutritionPlanRequest("Defisit", null, 2200, null,
				null, null, null, null, null, null, null), null, false);
		var cardio = cardioPlanService.createForMember(member.getId(), "Yürüyüş", null);
		cardioPlanService.update(cardio.id(), new CardioPlanDtos.UpsertPlan("Yürüyüş", null,
				List.of(new CardioPlanDtos.Session(null, "Her gün", "Yürüyüş", 30, null, null, null))));

		coachIsDone();

		assertThat(told(member)).containsExactly("Koçun yeni antrenman, beslenme ve kardiyo planını hazırladı");
	}

	@Test
	void shouldStaySilentAboutAnEmptyPlanUntilItIsWritten() {
		Member member = newMember(MemberStatus.ACTIVE);
		TrainingPlanResponse plan = emptyPlan(member, "Boş");
		nutritionPlanService.createForMember(member.getId(), new UpsertNutritionPlanRequest("Boş", null, null, null, null,
				null, null, null, null, null, null), null, false);
		coachIsDone();
		assertThat(told(member)).isEmpty();

		var exercise = exerciseService.create(new UpsertExerciseRequest("Hareket " + UUID.randomUUID(), MuscleGroup.SIRT,
				null, null, null));
		trainingPlanService.addExercise(plan.days().get(0).id(),
				new UpsertPlanExerciseRequest(exercise.id(), null, null, null, List.of("8-10"), null, null, null));
		coachIsDone();
		assertThat(told(member)).containsExactly("Koçun yeni antrenman planını hazırladı");
	}

	@Test
	void shouldAnnounceAPlanHandedOutAndOneSwitchedTo() {
		Member source = newMember(MemberStatus.ACTIVE);
		Member member = newMember(MemberStatus.ACTIVE);
		TrainingPlanResponse shared = writtenPlan(source, "Ortak");
		TrainingPlanResponse first = writtenPlan(member, "İlk");
		coachIsDone();

		trainingPlanService.assignCopies(shared.id(), List.of(member.getId()));
		coachIsDone();
		trainingPlanService.activatePlan(first.id());
		coachIsDone();
		// Pressed again on the plan that is active already: nothing new.
		trainingPlanService.activatePlan(first.id());
		coachIsDone();

		assertThat(told(member)).hasSize(3);
	}

	@Test
	void shouldNotAnnounceAnEditOrARestoreOfAnOldVersion() {
		Member member = newMember(MemberStatus.ACTIVE);
		TrainingPlanResponse plan = writtenPlan(member, "PPL");
		coachIsDone();
		trainingPlanService.updatePlan(plan.id(), new UpsertTrainingPlanRequest("PPL 2", null));
		historyService.record("TRAINING", plan.id(), "PPL 2",
				trainingPlanService.listForMember(member.getId()).get(0));
		var snapshot = snapshots.findAll().stream().filter(entry -> entry.getPlanId().equals(plan.id())).findFirst()
				.orElseThrow();

		restoreService.restore(snapshot.getId());
		coachIsDone();

		assertThat(told(member)).hasSize(1);
		assertThat(trainingPlanService.listForMember(member.getId())).filteredOn(TrainingPlanResponse::active)
				.extracting(TrainingPlanResponse::id).containsExactly(plan.id());
	}

	@Test
	void shouldWaitForAMemberWhoHasNotCompletedTheirAccount() {
		Member member = newMember(MemberStatus.PENDING_VERIFICATION);
		writtenPlan(member, "PPL");
		coachIsDone();
		assertThat(told(member)).isEmpty();

		member.activate(Instant.now());
		memberRepository.save(member);
		coachIsDone();
		assertThat(told(member)).hasSize(1);
	}
}
