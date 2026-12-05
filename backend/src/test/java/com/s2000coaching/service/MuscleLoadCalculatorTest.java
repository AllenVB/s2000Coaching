package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.repository.ExerciseDaySetCount;
import com.s2000coaching.web.dto.MuscleLoadResponse.MuscleSets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class MuscleLoadCalculatorTest {

	private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);

	private static Exercise exercise(String name, Map<Muscle, Integer> shares) {
		Exercise exercise = new Exercise(UUID.randomUUID(), name, MuscleGroup.GOGUS, null, null, Instant.now());
		exercise.setMuscles(shares);
		return exercise;
	}

	private static Map<UUID, Exercise> byId(Exercise... exercises) {
		return List.of(exercises).stream().collect(Collectors.toMap(Exercise::getId, Function.identity()));
	}

	private static MuscleSets of(List<MuscleSets> muscles, Muscle muscle) {
		return muscles.stream().filter(entry -> entry.muscle() == muscle).findFirst().orElseThrow();
	}

	@Nested
	class PerMuscle {

		private final Exercise bench = exercise("Bench Press",
				Map.of(Muscle.GOGUS, 60, Muscle.ON_OMUZ, 20, Muscle.TRICEPS, 20));
		private final Exercise pushdown = exercise("Pushdown", Map.of(Muscle.TRICEPS, 100));

		@Test
		void shouldKeepTheLastDayEachMuscleWasWorked() {
			List<MuscleSets> muscles = MuscleLoadCalculator.perMuscle(List.of(
					new ExerciseDaySetCount(bench.getId(), MONDAY, 3),
					new ExerciseDaySetCount(pushdown.getId(), MONDAY.plusDays(3), 3),
					new ExerciseDaySetCount(bench.getId(), MONDAY.plusDays(2), 3)), byId(bench, pushdown));

			assertThat(of(muscles, Muscle.GOGUS).lastTrained()).isEqualTo(MONDAY.plusDays(2));
			assertThat(of(muscles, Muscle.TRICEPS).lastTrained()).isEqualTo(MONDAY.plusDays(3));
			assertThat(of(muscles, Muscle.BALDIR).lastTrained()).isNull();
			assertThat(of(muscles, Muscle.BALDIR).exercises()).isEmpty();
		}

		@Test
		void shouldListTheExercisesBehindAMuscleMostEffectiveFirst() {
			List<MuscleSets> muscles = MuscleLoadCalculator.perMuscle(List.of(
					new ExerciseDaySetCount(bench.getId(), MONDAY, 3),
					new ExerciseDaySetCount(bench.getId(), MONDAY.plusDays(2), 3),
					new ExerciseDaySetCount(pushdown.getId(), MONDAY.plusDays(3), 4)), byId(bench, pushdown));

			MuscleSets triceps = of(muscles, Muscle.TRICEPS);
			assertThat(triceps.sets()).isEqualTo(6.0);
			assertThat(triceps.exercises()).extracting(entry -> entry.name()).containsExactly("Pushdown", "Bench Press");
			assertThat(triceps.exercises().get(1).sets()).isEqualTo(6);
			assertThat(triceps.exercises().get(1).share()).isEqualTo(20);
			assertThat(triceps.exercises().get(1).effectiveSets()).isEqualTo(2.0);
		}

		@Test
		void shouldRoundAThirdOfASetToTwoDecimals() {
			List<MuscleSets> muscles = MuscleLoadCalculator.perMuscle(
					List.of(new ExerciseDaySetCount(bench.getId(), MONDAY, 1)), byId(bench));

			assertThat(of(muscles, Muscle.ON_OMUZ).sets()).isEqualTo(0.33);
			assertThat(muscles.get(0).muscle()).isEqualTo(Muscle.GOGUS);
		}
	}

	@Nested
	class PerWeek {

		@Test
		void shouldStartEveryWeekOnMonday() {
			assertThat(MuscleLoadCalculator.weekStart(LocalDate.of(2026, 12, 6))).isEqualTo(MONDAY);
			assertThat(MuscleLoadCalculator.weekStart(MONDAY)).isEqualTo(MONDAY);
			assertThat(MuscleLoadCalculator.weekStart(LocalDate.of(2026, 11, 29))).isEqualTo(MONDAY.minusWeeks(1));
		}

		@Test
		void shouldPutASundayInTheWeekBeforeItsMonday() {
			Exercise pushdown = exercise("Pushdown", Map.of(Muscle.TRICEPS, 100));
			LocalDate sunday = MONDAY.minusDays(1);

			var weeks = MuscleLoadCalculator.perWeek(List.of(new ExerciseDaySetCount(pushdown.getId(), sunday, 2),
					new ExerciseDaySetCount(pushdown.getId(), MONDAY, 5)), byId(pushdown), List.of(sunday, MONDAY),
					MONDAY.plusDays(2), 2);

			assertThat(weeks.get(0).from()).isEqualTo(MONDAY.minusWeeks(1));
			assertThat(weeks.get(0).to()).isEqualTo(sunday);
			assertThat(weeks.get(0).sets()).containsEntry(Muscle.TRICEPS, 2.0);
			assertThat(weeks.get(1).sets()).containsEntry(Muscle.TRICEPS, 5.0);
			assertThat(weeks).allSatisfy(week -> assertThat(week.workouts()).isEqualTo(1));
		}

		@Test
		void shouldLeaveOutDaysBeforeTheFirstWeek() {
			Exercise pushdown = exercise("Pushdown", Map.of(Muscle.TRICEPS, 100));

			var weeks = MuscleLoadCalculator.perWeek(
					List.of(new ExerciseDaySetCount(pushdown.getId(), MONDAY.minusDays(1), 2)), byId(pushdown),
					List.of(MONDAY.minusDays(1)), MONDAY, 1);

			assertThat(weeks).singleElement().satisfies(week -> {
				assertThat(week.sets()).isEmpty();
				assertThat(week.workouts()).isZero();
			});
		}
	}
}
