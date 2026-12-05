package com.s2000coaching.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class MuscleSharesTest {

	private static Muscle focusOf(Map<Muscle, Integer> shares) {
		return shares.entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow().getKey();
	}

	@Nested
	class ForName {

		@ParameterizedTest(name = "{0} → {1}")
		@CsvSource({
				"Bench Press, GOGUS",
				"Chest Press, GOGUS",
				"Flat Barbell Bench Press, GOGUS",
				"Incline Dumbbell Press, GOGUS",
				"Decline Bench Press, GOGUS",
				"Pec Deck, GOGUS",
				"Cable Crossover, GOGUS",
				"Dips, GOGUS",
				"Şınav, GOGUS",
				"Close Grip Bench Press, TRICEPS",
				"Triceps Pushdown, TRICEPS",
				"Overhead Triceps Extension, TRICEPS",
				"Skull Crusher, TRICEPS",
				"Overhead Press, ON_OMUZ",
				"Arnold Press, ON_OMUZ",
				"Lateral Raise, YAN_OMUZ",
				"Front Raise, ON_OMUZ",
				"Face Pull, ARKA_OMUZ",
				"Reverse Pec Deck, ARKA_OMUZ",
				"Upright Row, YAN_OMUZ",
				"Shrug, TRAPEZ",
				"Lat Pulldown, KANAT",
				"Close Grip Lat Pulldown, KANAT",
				"BARFİKS, KANAT",
				"Chin Up, KANAT",
				"Barbell Row, KANAT",
				"T-Bar Row, KANAT",
				"Back Extension, BEL",
				"Hammer Curl, BICEPS",
				"Incline Dumbbell Curl, BICEPS",
				"Wrist Curl, ON_KOL",
				"Farmer Walk, ON_KOL",
				"Squat, ON_BACAK",
				"Leg Press, ON_BACAK",
				"Bulgarian Split Squat, ON_BACAK",
				"Leg Extension, ON_BACAK",
				"Leg Curl, ARKA_BACAK",
				"Romanian Deadlift, ARKA_BACAK",
				"Deadlift, KALCA",
				"Hip Thrust, KALCA",
				"Glute Kickback, KALCA",
				"Hip Abduction, KALCA",
				"Adductor Machine, IC_BACAK",
				"Standing Calf Raise, BALDIR",
				"Crunch, KARIN",
				"Hanging Leg Raise, KARIN",
				"Russian Twist, YAN_KARIN"
		})
		void shouldFocusOnTheMuscleTheExerciseIsFor(String name, Muscle focus) {
			Map<Muscle, Integer> shares = MuscleShares.forName(name, null);

			assertThat(shares).isNotEmpty();
			assertThat(focusOf(shares)).isEqualTo(focus);
		}

		@Test
		void shouldSplitAChestPressBetweenChestFrontDeltAndTriceps() {
			assertThat(MuscleShares.forName("Chest Press", null)).containsOnly(entry(Muscle.GOGUS, 60),
					entry(Muscle.ON_OMUZ, 20), entry(Muscle.TRICEPS, 20));
		}

		@Test
		void shouldReadABarePressAsAChestPressOnlyForChestOrUngroupedExercises() {
			assertThat(focusOf(MuscleShares.forName("Dumbell Press", null))).isEqualTo(Muscle.GOGUS);
			assertThat(focusOf(MuscleShares.forName("Dumbell Press", MuscleGroup.GOGUS))).isEqualTo(Muscle.GOGUS);
			assertThat(MuscleShares.forName("Dumbell Press", MuscleGroup.OMUZ)).isEmpty();
		}

		@Test
		void shouldKnowNothingOfAnUnknownOrBlankName() {
			assertThat(MuscleShares.forName("Burpee", null)).isEmpty();
			assertThat(MuscleShares.forName("  ", null)).isEmpty();
			assertThat(MuscleShares.forName(null, null)).isEmpty();
		}
	}

	@Test
	void shouldAddUpEveryRuleToAHundredInStepsOfFive() {
		assertThat(MuscleShares.allRuleShares()).allSatisfy(shares -> {
			assertThat(shares.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(MuscleShares.TOTAL);
			assertThat(shares.values()).allSatisfy(share -> assertThat(share % MuscleShares.STEP).isZero());
		});
	}

	@ParameterizedTest
	@EnumSource(value = MuscleGroup.class, names = { "KARDIYO", "TUM_VUCUT" }, mode = EnumSource.Mode.EXCLUDE)
	void shouldAddUpEveryGroupToAHundred(MuscleGroup group) {
		assertThat(MuscleShares.forGroup(group).values().stream().mapToInt(Integer::intValue).sum())
				.isEqualTo(MuscleShares.TOTAL);
	}

	@Nested
	class OnTheExercise {

		private static Exercise exercise(String name, MuscleGroup group) {
			return new Exercise(UUID.randomUUID(), name, group, null, null, Instant.now());
		}

		@Test
		void shouldPreferTheCoachsSplitOverTheName() {
			Exercise bench = exercise("Bench Press", MuscleGroup.GOGUS);
			bench.setMuscles(Map.of(Muscle.GOGUS, 70, Muscle.TRICEPS, 30));

			assertThat(bench.effectiveMuscles()).containsOnly(entry(Muscle.GOGUS, 70), entry(Muscle.TRICEPS, 30));
			assertThat(bench.muscleSource()).isEqualTo(MuscleSource.NAMED);
		}

		@Test
		void shouldReadTheNameBeforeTheGroup() {
			Exercise curl = exercise("Leg Curl", MuscleGroup.KOL);

			assertThat(focusOf(curl.effectiveMuscles())).isEqualTo(Muscle.ARKA_BACAK);
			assertThat(curl.muscleSource()).isEqualTo(MuscleSource.NAME);
		}

		@Test
		void shouldFallBackOnTheGroupForAnUnknownName() {
			Exercise exercise = exercise("Makine 3", MuscleGroup.KARIN);

			assertThat(exercise.effectiveMuscles()).containsOnly(entry(Muscle.KARIN, 80), entry(Muscle.YAN_KARIN, 20));
			assertThat(exercise.muscleSource()).isEqualTo(MuscleSource.GROUP);
		}

		@Test
		void shouldCountNothingForCardioOrAnUnknownUngroupedExercise() {
			assertThat(exercise("Koşu bandı", MuscleGroup.KARDIYO).effectiveMuscles()).isEmpty();
			assertThat(exercise("Burpee", null).muscleSource()).isEqualTo(MuscleSource.NONE);
		}
	}
}
