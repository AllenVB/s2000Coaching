package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.web.dto.MuscleLoadResponse;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest.SetEntry;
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
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * Against the real schema: an exercise's named muscles survive a round trip, and the muscle map counts a member's
 * logged sets through set → plan exercise → exercise, skipping sets without reps and sessions before the window.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class MuscleLoadIntegrationTest {

	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private TrainingPlanService trainingPlanService;
	@Autowired
	private WorkoutLogService workoutLogService;
	@Autowired
	private MuscleLoadService muscleLoadService;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private Clock clock;

	private Member newMember() {
		Member member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Test Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		return memberRepository.save(member);
	}

	private static double setsOf(MuscleLoadResponse response, Muscle muscle) {
		return response.muscles().stream().filter(entry -> entry.muscle() == muscle).findFirst().orElseThrow().sets();
	}

	@Test
	void shouldStoreNamedMusclesAndKeepThemWhenAnUpdateLeavesThemOut() {
		var created = exerciseService.create(new UpsertExerciseRequest("Bench " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, List.of(Muscle.GOGUS), List.of(Muscle.TRICEPS, Muscle.ON_OMUZ)));
		assertThat(created.primaryMuscles()).containsExactly(Muscle.GOGUS);
		assertThat(created.secondaryMuscles()).containsExactly(Muscle.ON_OMUZ, Muscle.TRICEPS);

		var renamed = exerciseService.update(created.id(),
				new UpsertExerciseRequest(created.name() + " 2", MuscleGroup.GOGUS, null, null));
		assertThat(renamed.primaryMuscles()).containsExactly(Muscle.GOGUS);

		var cleared = exerciseService.update(created.id(),
				new UpsertExerciseRequest(created.name(), MuscleGroup.GOGUS, null, null, List.of(), List.of()));
		assertThat(cleared.primaryMuscles()).isEmpty();
		assertThat(cleared.secondaryMuscles()).isEmpty();
	}

	@Test
	void shouldCountTheMembersLoggedSetsPerMuscleWithinTheWindow() {
		Member member = newMember();
		var bench = exerciseService.create(new UpsertExerciseRequest("Bench " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, List.of(Muscle.GOGUS), List.of(Muscle.TRICEPS)));
		var plan = trainingPlanService.createForMember(member.getId(), new UpsertTrainingPlanRequest("Plan", null), null,
				false);
		UUID dayId = plan.days().get(0).id();
		plan = trainingPlanService.addExercise(dayId,
				new UpsertPlanExerciseRequest(bench.id(), null, null, null, List.of("10", "10", "10"), null, null, null));
		UUID planExerciseId = plan.days().get(0).exercises().get(0).id();

		LocalDate today = LocalDate.now(clock);
		// Today: two sets with reps and one without; ten days ago: outside a seven-day window.
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, today, null, List.of(
				new SetEntry(planExerciseId, 1, 10, new BigDecimal("60"), null),
				new SetEntry(planExerciseId, 2, 8, new BigDecimal("60"), null),
				new SetEntry(planExerciseId, 3, 0, null, null))));
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, today.minusDays(10), null, List.of(
				new SetEntry(planExerciseId, 1, 10, new BigDecimal("50"), null))));

		MuscleLoadResponse week = muscleLoadService.forMember(member.getId(), 7);
		assertThat(week.workouts()).isEqualTo(1);
		assertThat(setsOf(week, Muscle.GOGUS)).isEqualTo(2.0);
		assertThat(setsOf(week, Muscle.TRICEPS)).isEqualTo(1.0);
		assertThat(setsOf(week, Muscle.BALDIR)).isZero();

		MuscleLoadResponse month = muscleLoadService.forMember(member.getId(), 30);
		assertThat(month.workouts()).isEqualTo(2);
		assertThat(setsOf(month, Muscle.GOGUS)).isEqualTo(3.0);
	}
}
