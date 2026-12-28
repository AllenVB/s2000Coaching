package com.s2000coaching.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What a member's logged sets say: best estimated one-rep max, whether the last session set a
 * record, weekly volume, and a plain-language suggestion for the next session.
 *
 * <p>Follows the engine's rule: where the data cannot support an answer it says so instead of
 * producing a number. An estimated 1RM is only taken from sets of 12 reps or fewer (the formula
 * is unreliable beyond that), a suggestion needs a numeric rep target and a logged weight, and a
 * suggestion resting on one session says it rests on one session.
 */
public final class TrainingStatsCalculator {

	/** Beyond this many reps a one-rep-max estimate is guesswork, so such sets are not used. */
	static final int MAX_REPS_FOR_1RM = 12;
	/** Average effort above this means the last session was already near the limit. */
	static final BigDecimal HARD_RPE = new BigDecimal("9.0");
	/** At or below this average effort, hitting the top of the rep range means "add weight". */
	static final BigDecimal EASY_ENOUGH_RPE = new BigDecimal("8.5");
	static final int VOLUME_WEEKS = 12;

	private static final Pattern REP_RANGE = Pattern.compile("^\\s*(\\d+)\\s*(?:[-–]\\s*(\\d+))?\\s*$");

	private TrainingStatsCalculator() {
	}

	public record SetFact(UUID exerciseId, String exerciseName, String prescribedReps, LocalDate date, int reps,
			BigDecimal weightKg, BigDecimal rpe) {
	}

	/** One workout's strongest set of one exercise as it was stored ({@code ExerciseRecord}). */
	public record RecordFact(UUID exerciseId, String exerciseName, String dayName, LocalDate on, BigDecimal weightKg,
			int reps, BigDecimal estimatedOneRepMaxKg) {
	}

	public record Best(BigDecimal estimatedOneRepMaxKg, BigDecimal weightKg, int reps, LocalDate on) {
	}

	/** kind is INCREASE, HOLD or INSUFFICIENT. */
	public record Suggestion(String kind, BigDecimal nextWeightKg, String text) {
	}

	/**
	 * One session's progress record: the set with the highest estimated one-rep max, and its weight and reps. Of
	 * 10 kg x 10 and 20 kg x 6 the second counts (24.0 kg against 13.3 kg). {@code dayName} is the plan day it was
	 * done on, as it was called then.
	 */
	public record ProgressPoint(LocalDate on, BigDecimal estimatedOneRepMaxKg, BigDecimal weightKg, int reps,
			String dayName) {
	}

	public record ExerciseStats(UUID exerciseId, String name, int sessions, LocalDate lastSessionOn,
			BigDecimal lastTopWeightKg, Best best, boolean newRecordInLastSession, Suggestion suggestion,
			List<ProgressPoint> progress) {
	}

	public record WeekVolume(LocalDate weekStart, int sets, BigDecimal volumeKg) {
	}

	public record Result(List<ExerciseStats> exercises, List<WeekVolume> weeklyVolume) {
	}

	/**
	 * @param facts the sets still logged, for sessions, volume and the suggestion
	 * @param records the stored record of every workout, for the bests and the progress line; these outlive the
	 *     programme, so an exercise may have records and no sets any more
	 */
	public static Result calculate(List<SetFact> facts, List<RecordFact> records, LocalDate today) {
		Map<UUID, List<SetFact>> setsOf = new LinkedHashMap<>();
		for (SetFact fact : facts) {
			setsOf.computeIfAbsent(fact.exerciseId(), k -> new ArrayList<>()).add(fact);
		}
		Map<UUID, List<RecordFact>> recordsOf = new LinkedHashMap<>();
		for (RecordFact record : records) {
			recordsOf.computeIfAbsent(record.exerciseId(), k -> new ArrayList<>()).add(record);
		}
		Set<UUID> ids = new LinkedHashSet<>(setsOf.keySet());
		ids.addAll(recordsOf.keySet());
		List<ExerciseStats> exercises = ids.stream()
				.map(id -> exerciseStats(id, setsOf.getOrDefault(id, List.of()), recordsOf.getOrDefault(id, List.of())))
				.sorted(Comparator.comparing(ExerciseStats::lastSessionOn).reversed()
						.thenComparing(ExerciseStats::name))
				.toList();
		return new Result(exercises, weeklyVolume(facts, today));
	}

	private static ExerciseStats exerciseStats(UUID id, List<SetFact> sets, List<RecordFact> records) {
		TreeMap<LocalDate, List<SetFact>> bySession = new TreeMap<>();
		sets.forEach(set -> bySession.computeIfAbsent(set.date(), k -> new ArrayList<>()).add(set));
		// One point per date: the stronger one when the exercise was done in two workouts of the same day.
		TreeMap<LocalDate, RecordFact> byDate = new TreeMap<>();
		records.forEach(record -> byDate.merge(record.on(), record,
				(one, other) -> STRONGEST.compare(other, one) > 0 ? other : one));

		TreeSet<LocalDate> sessions = new TreeSet<>(bySession.keySet());
		sessions.addAll(byDate.keySet());
		LocalDate last = sessions.last();

		// Only sets of 12 reps or fewer make a record; a longer one still has its point on the line.
		RecordFact best = null;
		RecordFact bestBeforeLast = null;
		for (RecordFact record : byDate.values()) {
			if (record.reps() > MAX_REPS_FOR_1RM) {
				continue;
			}
			if (best == null || record.estimatedOneRepMaxKg().compareTo(best.estimatedOneRepMaxKg()) > 0) {
				best = record;
			}
			if (!record.on().equals(last) && (bestBeforeLast == null || record.estimatedOneRepMaxKg()
					.compareTo(bestBeforeLast.estimatedOneRepMaxKg()) > 0)) {
				bestBeforeLast = record;
			}
		}
		// A record needs something to beat: the very first session sets a baseline, not a record.
		boolean newRecord = best != null && best.on().equals(last) && bestBeforeLast != null
				&& best.estimatedOneRepMaxKg().compareTo(bestBeforeLast.estimatedOneRepMaxKg()) > 0;

		List<ProgressPoint> progress = byDate.values().stream()
				.map(record -> new ProgressPoint(record.on(), record.estimatedOneRepMaxKg(), record.weightKg(),
						record.reps(), record.dayName()))
				.toList();

		String name = sets.isEmpty() ? records.get(0).exerciseName() : sets.get(0).exerciseName();
		List<SetFact> lastSets = bySession.getOrDefault(last, List.of());
		BigDecimal topWeight;
		Suggestion suggestion;
		if (lastSets.isEmpty()) {
			// The last workout went with its programme; only its record is left, and one set is no basis for a suggestion.
			topWeight = byDate.get(last).weightKg();
			suggestion = new Suggestion("INSUFFICIENT", null,
					"Son seans eski bir programdan; bu hareketi yeniden kaydedince ağırlık önerisi verilir.");
		} else {
			topWeight = lastSets.stream().map(SetFact::weightKg).filter(w -> w != null)
					.max(Comparator.naturalOrder()).orElse(null);
			// Prescription from the most recent set, so a changed rep target is the one used.
			suggestion = suggest(lastSets, lastSets.get(0).prescribedReps(), bySession.size());
		}
		Best shown = best == null ? null
				: new Best(best.estimatedOneRepMaxKg(), best.weightKg(), best.reps(), best.on());
		return new ExerciseStats(id, name, sessions.size(), last, topWeight, shown, newRecord, suggestion, progress);
	}

	/** Sets the estimate can be trusted for first, then the higher estimate, then the heavier weight. */
	private static final Comparator<RecordFact> STRONGEST = Comparator
			.comparing((RecordFact record) -> record.reps() <= MAX_REPS_FOR_1RM)
			.thenComparing(RecordFact::estimatedOneRepMaxKg)
			.thenComparing(RecordFact::weightKg);

	/**
	 * The set that stands for a workout on the progress line: the highest estimate among its sets of 12 reps or
	 * fewer. A workout with only longer sets is still a point, from the best of those, or exercises always done for
	 * 15 reps would have no line at all. Null when no set had both weight and reps.
	 */
	static Best sessionBest(List<SetFact> sets) {
		return sets.stream()
				.filter(set -> set.weightKg() != null && set.weightKg().signum() > 0 && set.reps() >= 1)
				.map(set -> new RecordFact(set.exerciseId(), set.exerciseName(), null, set.date(), set.weightKg(),
						set.reps(), epley(set.weightKg(), set.reps())))
				.max(STRONGEST)
				.map(top -> new Best(top.estimatedOneRepMaxKg(), top.weightKg(), top.reps(), top.on()))
				.orElse(null);
	}

	/** Epley: weight x (1 + reps / 30), and just the weight for a single. */
	static Best estimate(SetFact set) {
		if (set.weightKg() == null || set.weightKg().signum() <= 0 || set.reps() < 1
				|| set.reps() > MAX_REPS_FOR_1RM) {
			return null;
		}
		return new Best(epley(set.weightKg(), set.reps()), set.weightKg(), set.reps(), set.date());
	}

	private static BigDecimal epley(BigDecimal weightKg, int reps) {
		BigDecimal factor = reps == 1 ? BigDecimal.ONE
				: BigDecimal.ONE.add(BigDecimal.valueOf(reps).divide(BigDecimal.valueOf(30), 6, RoundingMode.HALF_UP));
		return weightKg.multiply(factor).setScale(1, RoundingMode.HALF_UP);
	}

	static Suggestion suggest(List<SetFact> lastSets, String prescribed, int sessions) {
		int[] range = parseRange(prescribed);
		if (range == null) {
			return new Suggestion("INSUFFICIENT", null,
					"Tekrar hedefi bir sayı ya da aralık olmadığı için ağırlık önerisi verilemiyor.");
		}
		List<SetFact> weighted = lastSets.stream()
				.filter(set -> set.weightKg() != null && set.weightKg().signum() > 0 && set.reps() > 0).toList();
		if (weighted.isEmpty()) {
			return new Suggestion("INSUFFICIENT", null,
					"Son seansta ağırlık girilmediği için öneri verilemiyor.");
		}
		BigDecimal top = weighted.stream().map(SetFact::weightKg).max(Comparator.naturalOrder()).orElseThrow();
		List<SetFact> working = weighted.stream().filter(set -> set.weightKg().compareTo(top) == 0).toList();
		int min = range[0];
		int max = range[1];
		BigDecimal avgRpe = average(working.stream().map(SetFact::rpe).filter(r -> r != null).toList());
		String basis = sessions == 1 ? " (yalnızca 1 seansa dayanıyor)" : "";

		boolean allAtTop = working.stream().allMatch(set -> set.reps() >= max);
		boolean anyBelow = working.stream().anyMatch(set -> set.reps() < min);

		if (avgRpe != null && avgRpe.compareTo(HARD_RPE) > 0) {
			return new Suggestion("HOLD", top,
					"Son seansı çok zor (ort. RPE %s) olarak işaretledin; %s kg ile devam et%s."
							.formatted(avgRpe.toPlainString(), plain(top), basis));
		}
		if (allAtTop && (avgRpe == null || avgRpe.compareTo(EASY_ENOUGH_RPE) <= 0)) {
			BigDecimal next = top.add(top.compareTo(new BigDecimal("100")) >= 0 ? new BigDecimal("5") : new BigDecimal("2.5"));
			return new Suggestion("INCREASE", next,
					"Çalışma setlerinin hepsinde üst hedefi (%d tekrar) yaptın; sonraki seans %s kg dene%s."
							.formatted(max, plain(next), basis));
		}
		if (anyBelow) {
			return new Suggestion("HOLD", top,
					"Bazı setlerde alt hedefin (%d) altında kaldın; %s kg ile tekrarı yükselt%s."
							.formatted(min, plain(top), basis));
		}
		return new Suggestion("HOLD", top,
				"Tekrar aralığındasın; üst hedefe (%d) ulaşana kadar %s kg ile devam et%s."
						.formatted(max, plain(top), basis));
	}

	/**
	 * The rep target to judge a session by. When the coach wrote each set's target (| joined), the working sets'
	 * target if they share one ("8-10" on every working set); the joined summary ("8-10-8-10-8-10") would read as
	 * nothing. Otherwise the exercise's one target. Null when the working sets differ (a pyramid). Warm-up, drop and
	 * other set kinds (| joined, null when all are working sets) are left out.
	 */
	static String repTarget(String reps, String setReps, String setTypes) {
		if (setReps == null || setReps.isBlank()) {
			return reps;
		}
		String[] targets = setReps.split(Pattern.quote("|"), -1);
		String[] kinds = setTypes == null ? new String[0] : setTypes.split(Pattern.quote("|"), -1);
		Set<String> working = new LinkedHashSet<>();
		for (int index = 0; index < targets.length; index++) {
			String kind = index < kinds.length ? kinds[index].trim() : "";
			if (kind.isEmpty() || "NORMAL".equals(kind)) {
				working.add(targets[index].chars().filter(c -> !Character.isWhitespace(c))
						.collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString());
			}
		}
		return working.size() == 1 ? working.iterator().next() : null;
	}

	static int[] parseRange(String prescribed) {
		if (prescribed == null) {
			return null;
		}
		Matcher matcher = REP_RANGE.matcher(prescribed);
		if (!matcher.matches()) {
			return null;
		}
		int low = Integer.parseInt(matcher.group(1));
		int high = matcher.group(2) == null ? low : Integer.parseInt(matcher.group(2));
		return low >= 1 && high >= low ? new int[] {low, high} : null;
	}

	private static List<WeekVolume> weeklyVolume(List<SetFact> facts, LocalDate today) {
		LocalDate thisWeek = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
		LocalDate first = thisWeek.minusWeeks(VOLUME_WEEKS - 1L);
		TreeMap<LocalDate, int[]> sets = new TreeMap<>();
		TreeMap<LocalDate, BigDecimal> volume = new TreeMap<>();
		for (int i = 0; i < VOLUME_WEEKS; i++) {
			sets.put(first.plusWeeks(i), new int[1]);
			volume.put(first.plusWeeks(i), BigDecimal.ZERO);
		}
		for (SetFact fact : facts) {
			LocalDate week = fact.date().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
			if (!sets.containsKey(week) || fact.reps() < 1) {
				continue;
			}
			sets.get(week)[0]++;
			if (fact.weightKg() != null) {
				volume.merge(week, fact.weightKg().multiply(BigDecimal.valueOf(fact.reps())), BigDecimal::add);
			}
		}
		List<WeekVolume> result = new ArrayList<>();
		sets.forEach((week, count) -> result.add(new WeekVolume(week, count[0], volume.get(week).setScale(0, RoundingMode.HALF_UP))));
		return result;
	}

	private static BigDecimal average(List<BigDecimal> values) {
		if (values.isEmpty()) {
			return null;
		}
		return values.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
				.divide(BigDecimal.valueOf(values.size()), 1, RoundingMode.HALF_UP);
	}

	private static String plain(BigDecimal value) {
		return value.stripTrailingZeros().toPlainString();
	}
}
