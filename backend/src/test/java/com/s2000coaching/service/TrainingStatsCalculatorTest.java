package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.TrainingStatsCalculator.RecordFact;
import com.s2000coaching.service.TrainingStatsCalculator.SetFact;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;

class TrainingStatsCalculatorTest {

	private static final UUID SQUAT = UUID.randomUUID();
	private static final LocalDate TODAY = LocalDate.of(2026, 10, 27); // a Tuesday

	private static SetFact set(LocalDate date, int reps, String kg, String rpe, String prescribed) {
		return new SetFact(SQUAT, "Squat", prescribed, date, reps, kg == null ? null : new BigDecimal(kg),
				rpe == null ? null : new BigDecimal(rpe));
	}

	private static TrainingStatsCalculator.ExerciseStats only(List<SetFact> facts) {
		return TrainingStatsCalculator.calculate(facts, recordsOf(facts), TODAY).exercises().get(0);
	}

	/** The records as saving those workouts would have stored them. */
	private static List<RecordFact> recordsOf(List<SetFact> facts) {
		return facts.stream().collect(Collectors.groupingBy(SetFact::date)).values().stream()
				.map(TrainingStatsCalculator::sessionBest)
				.filter(Objects::nonNull)
				.map(best -> new RecordFact(SQUAT, "Squat", "Bacak", best.on(), best.weightKg(), best.reps(),
						best.estimatedOneRepMaxKg()))
				.toList();
	}

	/** The programme was deleted and its sets with it: the line, the best and the name still stand. */
	@Test
	void shouldKeepTheProgressOfAnExerciseWhoseSetsAreGone() {
		var records = recordsOf(List.of(
				set(TODAY.minusDays(30), 5, "100", null, "5"),
				set(TODAY.minusDays(20), 5, "105", null, "5")));

		var squat = TrainingStatsCalculator.calculate(List.of(), records, TODAY).exercises().get(0);

		assertThat(squat.name()).isEqualTo("Squat");
		assertThat(squat.sessions()).isEqualTo(2);
		assertThat(squat.lastSessionOn()).isEqualTo(TODAY.minusDays(20));
		assertThat(squat.lastTopWeightKg()).isEqualByComparingTo("105");
		assertThat(squat.best().weightKg()).isEqualByComparingTo("105");
		assertThat(squat.newRecordInLastSession()).isTrue();
		assertThat(squat.suggestion().kind()).isEqualTo("INSUFFICIENT");
		assertThat(squat.progress()).extracting(p -> p.dayName()).containsExactly("Bacak", "Bacak");
	}

	@Test
	void shouldJoinTheOldProgrammesRecordsWithTheNewOnesSets() {
		var old = set(TODAY.minusDays(20), 5, "100", null, "5");
		var current = set(TODAY, 5, "95", null, "5");

		var squat = TrainingStatsCalculator.calculate(List.of(current), recordsOf(List.of(old, current)), TODAY)
				.exercises().get(0);

		assertThat(squat.progress()).extracting(p -> p.on()).containsExactly(TODAY.minusDays(20), TODAY);
		assertThat(squat.sessions()).isEqualTo(2);
		// 95 kg is not a record: the deleted programme's 100 kg still counts.
		assertThat(squat.newRecordInLastSession()).isFalse();
		assertThat(squat.best().weightKg()).isEqualByComparingTo("100");
	}

	@Test
	void shouldPutAHighRepWorkoutOnTheLineWithoutCallingItARecord() {
		var facts = List.of(
				set(TODAY.minusDays(7), 8, "15", null, "8"),
				set(TODAY, 15, "20", null, "15"));

		var stats = only(facts);

		// 20 x (1 + 15 / 30) = 30
		assertThat(stats.progress().get(1).estimatedOneRepMaxKg()).isEqualByComparingTo("30.0");
		assertThat(stats.progress().get(1).reps()).isEqualTo(15);
		assertThat(stats.best().weightKg()).isEqualByComparingTo("15");
		assertThat(stats.newRecordInLastSession()).isFalse();
	}

	@Test
	void shouldPreferASetTheEstimateCanBeTrustedForAsTheSessionsBest() {
		// 30 x 20 would read as 50 kg, but 35 x 8 (44.3) is the set the formula holds for.
		var best = TrainingStatsCalculator.sessionBest(List.of(
				set(TODAY, 20, "30", null, "8"), set(TODAY, 8, "35", null, "8")));

		assertThat(best.weightKg()).isEqualByComparingTo("35");
	}

	@Test
	void shouldHaveNoSessionBestWithoutAWeightedSet() {
		assertThat(TrainingStatsCalculator.sessionBest(List.of(
				set(TODAY, 8, null, null, "8"), set(TODAY, 8, "0", null, "8"), set(TODAY, 0, "50", null, "8")))).isNull();
	}

	@Test
	void shouldShowOnePointForTwoWorkoutsOfTheSameDate() {
		var records = List.of(
				new RecordFact(SQUAT, "Squat", "A", TODAY, new BigDecimal("100"), 5, new BigDecimal("116.7")),
				new RecordFact(SQUAT, "Squat", "B", TODAY, new BigDecimal("90"), 5, new BigDecimal("105.0")));

		var progress = TrainingStatsCalculator.calculate(List.of(), records, TODAY).exercises().get(0).progress();

		assertThat(progress).singleElement().satisfies(point -> assertThat(point.dayName()).isEqualTo("A"));
	}

	@Test
	void shouldEstimateOneRepMaxWithEpley() {
		// 100 kg x 5 -> 100 * (1 + 5/30) = 116.7
		var best = TrainingStatsCalculator.estimate(set(TODAY, 5, "100", null, "5"));

		assertThat(best.estimatedOneRepMaxKg()).isEqualByComparingTo("116.7");
	}

	@Test
	void shouldTakeASingleAtItsOwnWeight() {
		assertThat(TrainingStatsCalculator.estimate(set(TODAY, 1, "140", null, "1")).estimatedOneRepMaxKg())
				.isEqualByComparingTo("140.0");
	}

	/** Past about twelve reps the formula is guesswork, so it gives no number rather than a bad one. */
	@Test
	void shouldNotEstimateFromHighRepSetsOrSetsWithoutWeight() {
		assertThat(TrainingStatsCalculator.estimate(set(TODAY, 13, "40", null, "12"))).isNull();
		assertThat(TrainingStatsCalculator.estimate(set(TODAY, 8, null, null, "8"))).isNull();
		assertThat(TrainingStatsCalculator.estimate(set(TODAY, 8, "0", null, "8"))).isNull();
	}

	@Test
	void shouldFlagARecordOnlyWhenTheLastSessionBeatsEarlierOnes() {
		var facts = List.of(
				set(TODAY.minusDays(14), 8, "80", null, "8-10"),
				set(TODAY.minusDays(7), 8, "82.5", null, "8-10"),
				set(TODAY, 8, "85", null, "8-10"));

		assertThat(only(facts).newRecordInLastSession()).isTrue();
		assertThat(only(facts).best().weightKg()).isEqualByComparingTo("85");
	}

	@Test
	void shouldGiveOneProgressPointPerWeightedSessionWithItsBestSet() {
		var facts = List.of(
				set(TODAY.minusDays(14), 8, "80", null, "8-10"),
				set(TODAY.minusDays(14), 5, "90", null, "8-10"),
				set(TODAY.minusDays(7), 15, "60", null, "8-10"),
				set(TODAY, 8, "85", null, "8-10"));

		var progress = only(facts).progress();

		// Every weighted workout is a point, the 15-rep one too: 60 x (1 + 15 / 30).
		assertThat(progress).extracting(p -> p.on())
				.containsExactly(TODAY.minusDays(14), TODAY.minusDays(7), TODAY);
		assertThat(progress.get(0).estimatedOneRepMaxKg()).isEqualByComparingTo("105.0");
		assertThat(progress.get(1).estimatedOneRepMaxKg()).isEqualByComparingTo("90.0");
		assertThat(progress.get(2).estimatedOneRepMaxKg()).isEqualByComparingTo("107.7");
		assertThat(progress.get(0).weightKg()).isEqualByComparingTo("90");
		assertThat(progress.get(0).reps()).isEqualTo(5);
	}

	@Test
	void shouldKeepTheSetWithTheHighestEstimateAsTheSessionsRecordNotTheMostReps() {
		var facts = List.of(set(TODAY, 10, "10", null, "8-10"), set(TODAY, 6, "20", null, "8-10"));

		var point = only(facts).progress().get(0);

		assertThat(point.weightKg()).isEqualByComparingTo("20");
		assertThat(point.reps()).isEqualTo(6);
		assertThat(point.estimatedOneRepMaxKg()).isEqualByComparingTo("24.0");
	}

	@Test
	void shouldNotCallTheVeryFirstSessionARecord() {
		assertThat(only(List.of(set(TODAY, 8, "80", null, "8-10"))).newRecordInLastSession()).isFalse();
	}

	@Test
	void shouldNotFlagARecordWhenTheLastSessionWasWorse() {
		var facts = List.of(set(TODAY.minusDays(7), 8, "90", null, "8-10"), set(TODAY, 8, "80", null, "8-10"));

		assertThat(only(facts).newRecordInLastSession()).isFalse();
	}

	@Test
	void shouldSuggestMoreWeightWhenEverySetHitTheTopOfTheRange() {
		var facts = List.of(set(TODAY.minusDays(7), 10, "80", "8", "8-10"), set(TODAY.minusDays(7), 10, "80", "8", "8-10"),
				set(TODAY, 10, "80", "8", "8-10"), set(TODAY, 10, "80", "8", "8-10"));

		var suggestion = only(facts).suggestion();

		assertThat(suggestion.kind()).isEqualTo("INCREASE");
		assertThat(suggestion.nextWeightKg()).isEqualByComparingTo("82.5");
	}

	@Test
	void shouldStepByFiveKilosOnceThebarIsAtOneHundred() {
		var facts = List.of(set(TODAY.minusDays(7), 5, "100", null, "5"), set(TODAY, 5, "100", null, "5"));

		assertThat(only(facts).suggestion().nextWeightKg()).isEqualByComparingTo("105");
	}

	@Test
	void shouldHoldWhenTheTopOfTheRangeWasReachedButFelt_Hard() {
		var facts = List.of(set(TODAY.minusDays(7), 10, "80", "9.5", "8-10"), set(TODAY, 10, "80", "9.5", "8-10"));

		var suggestion = only(facts).suggestion();

		assertThat(suggestion.kind()).isEqualTo("HOLD");
		assertThat(suggestion.text()).contains("RPE");
	}

	@Test
	void shouldHoldAndAskForMoreRepsWhenBelowTheRange() {
		var facts = List.of(set(TODAY.minusDays(7), 6, "80", null, "8-10"), set(TODAY, 6, "80", null, "8-10"));

		var suggestion = only(facts).suggestion();

		assertThat(suggestion.kind()).isEqualTo("HOLD");
		assertThat(suggestion.nextWeightKg()).isEqualByComparingTo("80");
		assertThat(suggestion.text()).contains("alt hedefin (8)");
	}

	@Test
	void shouldHoldInsideTheRange() {
		var facts = List.of(set(TODAY.minusDays(7), 9, "80", null, "8-10"), set(TODAY, 9, "80", null, "8-10"));

		assertThat(only(facts).suggestion().kind()).isEqualTo("HOLD");
	}

	/** An answer resting on one session must say so. */
	@Test
	void shouldSayWhenASuggestionRestsOnASingleSession() {
		var suggestion = only(List.of(set(TODAY, 10, "80", null, "8-10"))).suggestion();

		assertThat(suggestion.text()).contains("yalnızca 1 seansa dayanıyor");
	}

	@Test
	void shouldGiveNoSuggestionForANonNumericTarget() {
		var suggestion = only(List.of(set(TODAY, 20, "40", null, "AMRAP"))).suggestion();

		assertThat(suggestion.kind()).isEqualTo("INSUFFICIENT");
		assertThat(suggestion.nextWeightKg()).isNull();
	}

	@Test
	void shouldGiveNoSuggestionWhenNoWeightWasLogged() {
		var suggestion = only(List.of(set(TODAY, 12, null, null, "10-12"))).suggestion();

		assertThat(suggestion.kind()).isEqualTo("INSUFFICIENT");
	}

	@Test
	void shouldOnlyJudgeTheHeaviestWeightOfTheSessionNotWarmUps() {
		// Warm-up 40 x 5, then the working sets: the 40 must not drag the verdict down.
		var facts = new ArrayList<SetFact>();
		facts.add(set(TODAY, 5, "40", null, "8-10"));
		facts.add(set(TODAY, 10, "80", null, "8-10"));
		facts.add(set(TODAY, 10, "80", null, "8-10"));

		assertThat(only(facts).suggestion().kind()).isEqualTo("INCREASE");
	}

	@Test
	void shouldParseRepTargets() {
		assertThat(TrainingStatsCalculator.parseRange("8-10")).containsExactly(8, 10);
		assertThat(TrainingStatsCalculator.parseRange(" 12 ")).containsExactly(12, 12);
		assertThat(TrainingStatsCalculator.parseRange("8–10")).containsExactly(8, 10);
		assertThat(TrainingStatsCalculator.parseRange("AMRAP")).isNull();
		assertThat(TrainingStatsCalculator.parseRange("10-8")).isNull();
		assertThat(TrainingStatsCalculator.parseRange(null)).isNull();
	}

	@Test
	void shouldTakeTheWorkingSetsSharedTargetWhenEachSetHasItsOwn() {
		// Stored as "8-10-8-10-8-10" in reps, which reads as no target at all.
		assertThat(TrainingStatsCalculator.repTarget("8-10-8-10-8-10", "8-10|8-10|8-10", null)).isEqualTo("8-10");
		// The warm-up's 15 is not a target to judge by.
		assertThat(TrainingStatsCalculator.repTarget("15-8-10-8-10", "15|8-10|8 - 10", "WARMUP|NORMAL|NORMAL"))
				.isEqualTo("8-10");
		// A drop set's target is left out too; a missing kind is a working set.
		assertThat(TrainingStatsCalculator.repTarget("10-10-12", "10|10|12", "NORMAL||DROP")).isEqualTo("10");
	}

	@Test
	void shouldHaveNoTargetForAPyramidAndKeepTheOneLineTarget() {
		assertThat(TrainingStatsCalculator.repTarget("12-10-8", "12|10|8", null)).isNull();
		assertThat(TrainingStatsCalculator.repTarget("8-10", null, null)).isEqualTo("8-10");
		assertThat(TrainingStatsCalculator.repTarget("8-10", " ", null)).isEqualTo("8-10");
	}

	@Test
	void shouldSuggestMoreWeightForAPerSetPlanOnceItsTargetIsResolved() {
		String target = TrainingStatsCalculator.repTarget("8-10-8-10", "8-10|8-10", null);
		var facts = List.of(set(TODAY, 10, "60", null, target), set(TODAY, 10, "60", null, target));

		assertThat(only(facts).suggestion().kind()).isEqualTo("INCREASE");
		assertThat(only(facts).suggestion().nextWeightKg()).isEqualByComparingTo("62.5");
	}

	@Test
	void shouldSumVolumePerWeekForTwelveWeeksIncludingEmptyOnes() {
		var facts = List.of(set(TODAY, 10, "80", null, "10"), set(TODAY.minusDays(1), 10, "80", null, "10"),
				set(TODAY.minusWeeks(2), 5, "100", null, "5"));

		var weeks = TrainingStatsCalculator.calculate(facts, List.of(), TODAY).weeklyVolume();

		assertThat(weeks).hasSize(12);
		assertThat(weeks.get(11).weekStart()).isEqualTo(LocalDate.of(2026, 10, 26)); // Monday of this week
		assertThat(weeks.get(11).volumeKg()).isEqualByComparingTo("1600");
		assertThat(weeks.get(11).sets()).isEqualTo(2);
		assertThat(weeks.get(9).volumeKg()).isEqualByComparingTo("500");
		assertThat(weeks.get(10).sets()).isZero();
	}

	@Test
	void shouldIgnoreSessionsOlderThanTheVolumeWindow() {
		var weeks = TrainingStatsCalculator.calculate(List.of(set(TODAY.minusWeeks(30), 10, "80", null, "10")), List.of(), TODAY)
				.weeklyVolume();

		assertThat(weeks).allSatisfy(week -> assertThat(week.sets()).isZero());
	}
}
