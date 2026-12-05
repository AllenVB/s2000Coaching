package com.s2000coaching.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class ExerciseMusclesTest {

	private static Exercise exercise(MuscleGroup group) {
		return new Exercise(UUID.randomUUID(), "Hareket", group, null, null, Instant.now());
	}

	@Nested
	class EffectiveMuscles {

		@Test
		void shouldFallBackOnTheGroupWhenNoMuscleIsNamed() {
			assertThat(exercise(MuscleGroup.BACAK).effectiveMuscles()).containsOnly(
					entry(Muscle.ON_BACAK, MuscleRole.PRIMARY), entry(Muscle.ARKA_BACAK, MuscleRole.PRIMARY),
					entry(Muscle.KALCA, MuscleRole.PRIMARY), entry(Muscle.IC_BACAK, MuscleRole.SECONDARY),
					entry(Muscle.BALDIR, MuscleRole.SECONDARY));
		}

		@Test
		void shouldCountNothingForCardioFullBodyOrAnUngroupedExercise() {
			assertThat(exercise(MuscleGroup.KARDIYO).effectiveMuscles()).isEmpty();
			assertThat(exercise(MuscleGroup.TUM_VUCUT).effectiveMuscles()).isEmpty();
			assertThat(exercise(null).effectiveMuscles()).isEmpty();
		}

		@Test
		void shouldUseTheNamedMusclesOverTheGroup() {
			Exercise bench = exercise(MuscleGroup.GOGUS);
			bench.setMuscles(List.of(Muscle.GOGUS), List.of(Muscle.TRICEPS));

			assertThat(bench.effectiveMuscles()).containsOnly(entry(Muscle.GOGUS, MuscleRole.PRIMARY),
					entry(Muscle.TRICEPS, MuscleRole.SECONDARY));
		}
	}

	@Test
	void shouldKeepAMuscleNamedBothWaysAsTheMainOne() {
		Exercise exercise = exercise(MuscleGroup.OMUZ);
		exercise.setMuscles(List.of(Muscle.YAN_OMUZ), List.of(Muscle.YAN_OMUZ, Muscle.TRAPEZ));

		assertThat(exercise.getMuscles()).containsOnly(entry(Muscle.YAN_OMUZ, MuscleRole.PRIMARY),
				entry(Muscle.TRAPEZ, MuscleRole.SECONDARY));
	}

	@Test
	void shouldGiveEveryGroupThatWorksMusclesAtLeastOneMainMuscle() {
		for (MuscleGroup group : MuscleGroup.values()) {
			if (group == MuscleGroup.KARDIYO || group == MuscleGroup.TUM_VUCUT) {
				continue;
			}
			assertThat(MuscleDefaults.forGroup(group)).as(group.name()).containsValue(MuscleRole.PRIMARY);
		}
	}
}
