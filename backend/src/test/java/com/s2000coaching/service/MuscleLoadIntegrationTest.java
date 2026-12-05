package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.domain.MuscleSource;
import com.s2000coaching.web.dto.MuscleShareEntry;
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
	void shouldStoreTheCoachsSplitAndKeepItWhenAnUpdateLeavesItOut() {
		List<MuscleShareEntry> split = List.of(new MuscleShareEntry(Muscle.GOGUS, 70),
				new MuscleShareEntry(Muscle.TRICEPS, 15), new MuscleShareEntry(Muscle.ON_OMUZ, 15));
		var created = exerciseService.create(new UpsertExerciseRequest("Bench " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, split));
		assertThat(created.muscleShares()).containsExactly(new MuscleShareEntry(Muscle.GOGUS, 70),
				new MuscleShareEntry(Muscle.ON_OMUZ, 15), new MuscleShareEntry(Muscle.TRICEPS, 15));
		assertThat(created.muscleSource()).isEqualTo(MuscleSource.NAMED);

		var renamed = exerciseService.update(created.id(),
				new UpsertExerciseRequest(created.name() + " 2", MuscleGroup.GOGUS, null, null));
		assertThat(renamed.muscleShares()).hasSize(3);

		var cleared = exerciseService.update(created.id(),
				new UpsertExerciseRequest(created.name(), MuscleGroup.GOGUS, null, null, List.of()));
		assertThat(cleared.muscleShares()).isEmpty();
		assertThat(cleared.muscleSource()).isEqualTo(MuscleSource.NAME);
		assertThat(cleared.effectiveMuscleShares()).first().isEqualTo(new MuscleShareEntry(Muscle.GOGUS, 60));
	}

	@Test
	void shouldCountTheMembersLoggedSetsPerMuscleWithinTheWindow() {
		Member member = newMember();
		var bench = exerciseService.create(new UpsertExerciseRequest("Bench " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, List.of(new MuscleShareEntry(Muscle.GOGUS, 80), new MuscleShareEntry(Muscle.TRICEPS, 20))));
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
		assertThat(setsOf(week, Muscle.TRICEPS)).isEqualTo(0.5);
		assertThat(setsOf(week, Muscle.BALDIR)).isZero();

		MuscleLoadResponse month = muscleLoadService.forMember(member.getId(), 30);
		assertThat(month.workouts()).isEqualTo(2);
		assertThat(setsOf(month, Muscle.GOGUS)).isEqualTo(3.0);
		var chest = month.muscles().stream().filter(entry -> entry.muscle() == Muscle.GOGUS).findFirst().orElseThrow();
		assertThat(chest.lastTrained()).isEqualTo(today);
		assertThat(chest.exercises()).singleElement().satisfies(entry -> {
			assertThat(entry.exerciseId()).isEqualTo(bench.id());
			assertThat(entry.sets()).isEqualTo(3);
			assertThat(entry.share()).isEqualTo(80);
		});

		// Three weeks reach back at least fourteen days, so both sessions are in; the current week is last.
		var weeks = muscleLoadService.weeksForMember(member.getId(), 3).weeks();
		assertThat(weeks).hasSize(3);
		assertThat(weeks.get(2).sets()).containsEntry(Muscle.GOGUS, 2.0);
		assertThat(weeks.stream().mapToDouble(entry -> entry.sets().getOrDefault(Muscle.GOGUS, 0.0)).sum()).isEqualTo(3.0);
		assertThat(weeks.stream().mapToLong(entry -> entry.workouts()).sum()).isEqualTo(2);
	}
}
