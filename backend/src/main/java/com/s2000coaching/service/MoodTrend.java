package com.s2000coaching.service;

import com.s2000coaching.service.AttentionScorer.Reason;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Reads a member's daily "bugün nasılsın" answers for the attention list. Pure, so the thresholds are tested without
 * a database.
 *
 * <ul>
 * <li><b>LOW_MOOD</b>: the last three answers of the past week all average 2 or less: a bad stretch, not one bad day.
 * <li><b>MOOD_FALLING</b>: one of energy, sleep or motivation averaged at least a point lower this week than the
 * week before, with at least three answers in each, so a single missing or odd day does not raise it.
 * </ul>
 */
public final class MoodTrend {

	static final double LOW_AVERAGE = 2.0;
	static final int LOW_STREAK = 3;
	static final double FALL = 1.0;
	static final int MIN_ANSWERS_PER_WEEK = 3;

	private MoodTrend() {
	}

	public record Entry(LocalDate day, int energy, int sleep, int motivation) {

		double average() {
			return (energy + sleep + motivation) / 3.0;
		}
	}

	/** Null when there is nothing to say. {@code entries} may come in any order. */
	public static Reason reason(List<Entry> entries, LocalDate today) {
		LocalDate weekStart = today.minusDays(6);
		LocalDate previousStart = today.minusDays(13);
		List<Entry> thisWeek = entries.stream().filter(e -> !e.day().isBefore(weekStart) && !e.day().isAfter(today))
				.sorted(Comparator.comparing(Entry::day)).toList();
		List<Entry> lastWeek = entries.stream().filter(e -> !e.day().isBefore(previousStart) && e.day().isBefore(weekStart))
				.toList();

		if (thisWeek.size() >= LOW_STREAK
				&& thisWeek.subList(thisWeek.size() - LOW_STREAK, thisWeek.size()).stream().allMatch(e -> e.average() <= LOW_AVERAGE)) {
			return new Reason("LOW_MOOD", "Son %d günlük durumu düşük (enerji, uyku, motivasyon)".formatted(LOW_STREAK), 3);
		}

		if (thisWeek.size() >= MIN_ANSWERS_PER_WEEK && lastWeek.size() >= MIN_ANSWERS_PER_WEEK) {
			String worst = null;
			double worstDrop = 0;
			double worstBefore = 0;
			double worstNow = 0;
			for (String name : List.of("enerji", "uyku", "motivasyon")) {
				double before = mean(lastWeek, name);
				double now = mean(thisWeek, name);
				if (before - now >= FALL && before - now > worstDrop) {
					worst = name;
					worstDrop = before - now;
					worstBefore = before;
					worstNow = now;
				}
			}
			if (worst != null) {
				return new Reason("MOOD_FALLING", "Bu hafta %s düşüyor (%s → %s)".formatted(worst, one(worstBefore), one(worstNow)), 2);
			}
		}
		return null;
	}

	private static double mean(List<Entry> entries, String name) {
		return entries.stream().mapToInt(e -> switch (name) {
			case "enerji" -> e.energy();
			case "uyku" -> e.sleep();
			default -> e.motivation();
		}).average().orElse(0);
	}

	/** "4,3": one decimal, Turkish comma. */
	private static String one(double value) {
		return String.format(Locale.ROOT, "%.1f", value).replace('.', ',');
	}
}
