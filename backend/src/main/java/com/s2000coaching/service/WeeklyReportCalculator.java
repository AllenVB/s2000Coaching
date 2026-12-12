package com.s2000coaching.service;

import com.s2000coaching.web.dto.WeeklyReportResponse;
import com.s2000coaching.web.dto.WeeklyReportResponse.Row;
import com.s2000coaching.web.dto.WeeklyReportResponse.Totals;
import java.math.BigDecimal;
import java.text.Collator;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Builds the coach's weekly report from figures fetched once for the whole roster. Pure, so the week's edges, the
 * weight change and what counts as a record are checked without a database.
 */
public final class WeeklyReportCalculator {

	private WeeklyReportCalculator() {
	}

	public record MemberRef(UUID id, String fullName) {
	}

	/** One weight entry: (member, day, kg). */
	public record Weight(UUID memberId, LocalDate on, BigDecimal kg) {
	}

	/** Best estimated 1RM of one exercise before the week and within it; either may be null. */
	public record Best(UUID memberId, BigDecimal before, BigDecimal during) {
	}

	/** The Monday of the week {@code day} falls in. */
	public static LocalDate weekStart(LocalDate day) {
		return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
	}

	/** Without an asked week: the last finished one, the week the coach looks back on on a Monday morning. */
	public static LocalDate defaultWeek(LocalDate today) {
		return weekStart(today).minusWeeks(1);
	}

	public static WeeklyReportResponse build(LocalDate monday, List<MemberRef> members, Map<UUID, Long> workouts,
			Map<UUID, Long> plannedDays, Set<UUID> checkIns, List<Weight> weights, List<Best> bests,
			Map<UUID, LocalDate> lastWorkout) {
		LocalDate sunday = monday.plusDays(6);
		Map<UUID, Integer> records = new HashMap<>();
		for (Best best : bests) {
			if (best.before() != null && best.during() != null && best.during().compareTo(best.before()) > 0) {
				records.merge(best.memberId(), 1, Integer::sum);
			}
		}
		Map<UUID, Weight> lastInWeek = new HashMap<>();
		Map<UUID, Weight> lastBefore = new HashMap<>();
		for (Weight weight : weights) {
			if (weight.on().isAfter(sunday)) {
				continue;
			}
			Map<UUID, Weight> target = weight.on().isBefore(monday) ? lastBefore : lastInWeek;
			target.merge(weight.memberId(), weight, (a, b) -> a.on().isAfter(b.on()) ? a : b);
		}

		Collator collator = Collator.getInstance(Locale.forLanguageTag("tr"));
		List<Row> rows = new ArrayList<>();
		for (MemberRef member : members) {
			UUID id = member.id();
			Weight now = lastInWeek.get(id);
			Weight before = lastBefore.get(id);
			BigDecimal change = now != null && before != null ? now.kg().subtract(before.kg()) : null;
			LocalDate last = lastWorkout.get(id);
			rows.add(new Row(id, member.fullName(), workouts.getOrDefault(id, 0L).intValue(),
					plannedDays.containsKey(id) ? plannedDays.get(id).intValue() : null, checkIns.contains(id),
					now == null ? null : now.kg(), change, records.getOrDefault(id, 0),
					last != null && !last.isAfter(sunday) ? last : null));
		}
		rows.sort(Comparator.comparing(Row::fullName, collator));

		int workoutTotal = rows.stream().mapToInt(Row::workouts).sum();
		int checkInTotal = (int) rows.stream().filter(Row::checkInSent).count();
		int recordTotal = rows.stream().mapToInt(Row::records).sum();
		int idle = (int) rows.stream().filter(row -> row.workouts() == 0).count();
		return new WeeklyReportResponse(monday, sunday,
				new Totals(rows.size(), workoutTotal, checkInTotal, recordTotal, idle), List.copyOf(rows));
	}
}
