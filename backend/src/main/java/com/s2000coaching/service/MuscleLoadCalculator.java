package com.s2000coaching.service;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleShares;
import com.s2000coaching.repository.ExerciseDaySetCount;
import com.s2000coaching.web.dto.MuscleLoadResponse.ExerciseContribution;
import com.s2000coaching.web.dto.MuscleLoadResponse.MuscleSets;
import com.s2000coaching.web.dto.MuscleWeeksResponse.Week;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The muscle map's arithmetic, apart from the database: a set counts 1 for the muscle with the largest share of its
 * exercise and {@code share / largest} for every other muscle ("effective sets").
 */
final class MuscleLoadCalculator {

	private MuscleLoadCalculator() {
	}

	/** Every muscle (unworked ones with 0), most worked first; ties in the muscles' own order. */
	static List<MuscleSets> perMuscle(Collection<ExerciseDaySetCount> rows, Map<UUID, Exercise> exercises) {
		Map<Muscle, Double> sets = zeroes();
		Map<Muscle, LocalDate> last = new EnumMap<>(Muscle.class);
		Map<Muscle, Map<UUID, Long>> setsByExercise = new EnumMap<>(Muscle.class);
		for (ExerciseDaySetCount row : rows) {
			Exercise exercise = exercises.get(row.exerciseId());
			if (exercise == null) {
				continue;
			}
			Map<Muscle, Integer> shares = exercise.effectiveMuscles();
			double largest = MuscleShares.largest(shares);
			shares.forEach((muscle, share) -> {
				sets.merge(muscle, row.sets() * share / largest, Double::sum);
				last.merge(muscle, row.on(), (a, b) -> a.isAfter(b) ? a : b);
				setsByExercise.computeIfAbsent(muscle, key -> new HashMap<>())
						.merge(row.exerciseId(), row.sets(), Long::sum);
			});
		}
		return sets.entrySet().stream()
				.map(entry -> new MuscleSets(entry.getKey(), round(entry.getValue()), last.get(entry.getKey()),
						contributions(entry.getKey(), setsByExercise.getOrDefault(entry.getKey(), Map.of()), exercises)))
				.sorted(Comparator.comparingDouble(MuscleSets::sets).reversed()
						.thenComparing(entry -> entry.muscle().ordinal()))
				.toList();
	}

	private static List<ExerciseContribution> contributions(Muscle muscle, Map<UUID, Long> setsByExercise,
			Map<UUID, Exercise> exercises) {
		return setsByExercise.entrySet().stream()
				.map(entry -> {
					Exercise exercise = exercises.get(entry.getKey());
					Map<Muscle, Integer> shares = exercise.effectiveMuscles();
					int share = shares.get(muscle);
					double effective = entry.getValue() * share / (double) MuscleShares.largest(shares);
					return new ExerciseContribution(exercise.getId(), exercise.getName(), entry.getValue(), share,
							round(effective));
				})
				.sorted(Comparator.comparingDouble(ExerciseContribution::effectiveSets).reversed()
						.thenComparing(ExerciseContribution::name))
				.toList();
	}

	/** The Monday that starts the week of {@code day}. */
	static LocalDate weekStart(LocalDate day) {
		return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
	}

	/** {@code count} weeks up to and including the one of {@code today}, oldest first. */
	static List<Week> perWeek(Collection<ExerciseDaySetCount> rows, Map<UUID, Exercise> exercises,
			Collection<LocalDate> workoutDays, LocalDate today, int count) {
		LocalDate first = weekStart(today).minusWeeks(count - 1L);
		List<Map<Muscle, Double>> sets = new ArrayList<>();
		long[] workouts = new long[count];
		for (int week = 0; week < count; week++) {
			sets.add(new EnumMap<>(Muscle.class));
		}
		for (ExerciseDaySetCount row : rows) {
			int week = weekIndex(first, row.on(), count);
			Exercise exercise = exercises.get(row.exerciseId());
			if (week < 0 || exercise == null) {
				continue;
			}
			Map<Muscle, Integer> shares = exercise.effectiveMuscles();
			double largest = MuscleShares.largest(shares);
			shares.forEach((muscle, share) -> sets.get(week).merge(muscle, row.sets() * share / largest, Double::sum));
		}
		for (LocalDate day : workoutDays) {
			int week = weekIndex(first, day, count);
			if (week >= 0) {
				workouts[week]++;
			}
		}
		List<Week> weeks = new ArrayList<>();
		for (int week = 0; week < count; week++) {
			Map<Muscle, Double> rounded = new EnumMap<>(Muscle.class);
			sets.get(week).forEach((muscle, value) -> rounded.put(muscle, round(value)));
			LocalDate from = first.plusWeeks(week);
			weeks.add(new Week(from, from.plusDays(6), workouts[week], rounded));
		}
		return weeks;
	}

	private static int weekIndex(LocalDate first, LocalDate day, int count) {
		if (day.isBefore(first)) {
			return -1;
		}
		long index = (day.toEpochDay() - first.toEpochDay()) / 7;
		return index < count ? (int) index : -1;
	}

	private static Map<Muscle, Double> zeroes() {
		Map<Muscle, Double> sets = new EnumMap<>(Muscle.class);
		Arrays.stream(Muscle.values()).forEach(muscle -> sets.put(muscle, 0.0));
		return sets;
	}

	/** Two decimals: a third of a set reads 0.33, not 0.333…. */
	private static double round(double value) {
		return Math.round(value * 100) / 100.0;
	}
}
