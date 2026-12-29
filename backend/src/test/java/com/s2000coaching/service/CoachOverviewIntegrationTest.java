package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Membership;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MembershipRepository;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest.SetEntry;
import com.s2000coaching.web.dto.StrengthReportResponse;
import com.s2000coaching.web.dto.UpsertExerciseRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CoachOverviewIntegrationTest {

	@Autowired
	private CoachOverviewService service;
	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private TrainingPlanService trainingPlanService;
	@Autowired
	private WorkoutLogService workoutLogService;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private MembershipRepository membershipRepository;
	@Autowired
	private Clock clock;

	private LocalDate today;
	private Member member;
	private UUID dayId;
	private UUID planExerciseId;
	private String exerciseName;

	private Member newMember(MemberStatus status) {
		Member created = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Güç Üye", "", 180,
				new BigDecimal("80.00"), "yok", status, Instant.now());
		created.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		return memberRepository.save(created);
	}

	@BeforeEach
	void aMemberWithOneExercise() {
		today = LocalDate.now(clock);
		member = newMember(MemberStatus.ACTIVE);
		exerciseName = "Squat " + UUID.randomUUID();
		var exercise = exerciseService.create(new UpsertExerciseRequest(exerciseName, MuscleGroup.BACAK, null, null, null));
		var plan = trainingPlanService.createForMember(member.getId(), new UpsertTrainingPlanRequest("Plan", null), null, false);
		dayId = plan.days().get(0).id();
		planExerciseId = trainingPlanService.addExercise(dayId, new UpsertPlanExerciseRequest(exercise.id(), null, null, null,
				List.of("5"), null, null, null)).days().get(0).exercises().get(0).id();
	}

	private void lift(LocalDate day, int reps, String kg) {
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, day, null,
				List.of(new SetEntry(planExerciseId, 1, reps, new BigDecimal(kg), null))));
	}

	private StrengthReportResponse.Row rowOf(StrengthReportResponse report) {
		return report.members().stream().filter(row -> row.memberId().equals(member.getId())).findFirst().orElseThrow();
	}

	@Test
	void shouldCompareTheBestOfTwoStretches() {
		lift(today.minusDays(56), 6, "200"); // the day before the earlier stretch
		lift(today.minusDays(55), 6, "100"); // its first day: 120
		lift(today.minusDays(28), 6, "105"); // its last day: 126
		lift(today.minusDays(27), 6, "110"); // the later stretch's first day: 132
		lift(today, 15, "120"); // more than 12 reps is no record

		StrengthReportResponse report = service.strength(28);

		assertThat(report.recentFrom()).isEqualTo(today.minusDays(27));
		assertThat(report.previousFrom()).isEqualTo(today.minusDays(55));
		assertThat(rowOf(report).lifts()).singleElement().satisfies(lift -> {
			assertThat(lift.exerciseName()).isEqualTo(exerciseName);
			assertThat(lift.previousKg()).isEqualByComparingTo("126");
			assertThat(lift.recentKg()).isEqualByComparingTo("132");
			assertThat(lift.lastOn()).isEqualTo(today.minusDays(27));
		});
	}

	@Test
	void shouldLeaveTheEarlierSideEmptyForANewExerciseAndListAMemberWithNoLifts() {
		assertThat(rowOf(service.strength(28)).lifts()).isEmpty();

		lift(today, 5, "60");

		assertThat(rowOf(service.strength(28)).lifts()).singleElement().satisfies(lift -> {
			assertThat(lift.previousKg()).isNull();
			assertThat(lift.recentKg()).isEqualByComparingTo("70");
		});
	}

	@Test
	void shouldRefuseAStretchOutOfRange() {
		assertThatThrownBy(() -> service.strength(6)).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.strength(183)).isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldGiveEachMembersLastWorkoutMembershipEndAndPlans() {
		Member pending = newMember(MemberStatus.PENDING_VERIFICATION);
		lift(today.minusDays(3), 5, "60");
		lift(today.minusDays(9), 5, "60");
		membershipRepository.save(new Membership(UUID.randomUUID(), member, null, "Eski", today.minusDays(60),
				today.minusDays(30), Instant.now()));
		membershipRepository.save(new Membership(UUID.randomUUID(), member, null, "Yeni", today.minusDays(29),
				today.plusDays(10), Instant.now()));

		var rows = service.members();

		assertThat(rows).filteredOn(row -> row.memberId().equals(member.getId())).singleElement().satisfies(row -> {
			assertThat(row.lastWorkoutOn()).isEqualTo(today.minusDays(3));
			assertThat(row.membershipEndsOn()).isEqualTo(today.plusDays(10));
			assertThat(row.hasTrainingPlan()).isTrue();
			assertThat(row.hasNutritionPlan()).isFalse();
		});
		assertThat(rows).filteredOn(row -> row.memberId().equals(pending.getId())).singleElement().satisfies(row -> {
			assertThat(row.lastWorkoutOn()).isNull();
			assertThat(row.membershipEndsOn()).isNull();
			assertThat(row.hasTrainingPlan()).isFalse();
		});
	}
}
