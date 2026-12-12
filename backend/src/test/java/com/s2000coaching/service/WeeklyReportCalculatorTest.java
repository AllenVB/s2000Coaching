package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.WeeklyReportCalculator.Best;
import com.s2000coaching.service.WeeklyReportCalculator.MemberRef;
import com.s2000coaching.service.WeeklyReportCalculator.Weight;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class WeeklyReportCalculatorTest {

	private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);
	private static final UUID ZEYNEP = UUID.randomUUID();
	private static final UUID AHMET = UUID.randomUUID();
	private static final List<MemberRef> MEMBERS = List.of(new MemberRef(ZEYNEP, "Zeynep Kaya"),
			new MemberRef(AHMET, "Ahmet Çelik"));

	private static Weight weight(UUID member, LocalDate on, String kg) {
		return new Weight(member, on, new BigDecimal(kg));
	}

	private static Best best(UUID member, String before, String during) {
		return new Best(member, before == null ? null : new BigDecimal(before), during == null ? null : new BigDecimal(during));
	}

	@Nested
	class Weeks {

		@Test
		void shouldStartTheWeekOnMondayWhateverDayIsAsked() {
			assertThat(WeeklyReportCalculator.weekStart(LocalDate.of(2026, 12, 6))).isEqualTo(MONDAY); // Sunday
			assertThat(WeeklyReportCalculator.weekStart(MONDAY)).isEqualTo(MONDAY);
		}

		@Test
		void shouldDefaultToTheLastFinishedWeek() {
			assertThat(WeeklyReportCalculator.defaultWeek(LocalDate.of(2026, 12, 7))).isEqualTo(MONDAY); // next Monday
			assertThat(WeeklyReportCalculator.defaultWeek(LocalDate.of(2026, 12, 10))).isEqualTo(MONDAY);
		}
	}

	@Nested
	class Rows {

		@Test
		void shouldSortByNameInTurkishAndFillEachMembersWeek() {
			var report = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(ZEYNEP, 3L), Map.of(ZEYNEP, 4L, AHMET, 3L),
					Set.of(ZEYNEP), List.of(), List.of(), Map.of(ZEYNEP, MONDAY.plusDays(5)));

			assertThat(report.weekStart()).isEqualTo(MONDAY);
			assertThat(report.weekEnd()).isEqualTo(LocalDate.of(2026, 12, 6));
			assertThat(report.rows()).extracting(row -> row.fullName()).containsExactly("Ahmet Çelik", "Zeynep Kaya");
			var zeynep = report.rows().get(1);
			assertThat(zeynep.workouts()).isEqualTo(3);
			assertThat(zeynep.plannedDays()).isEqualTo(4);
			assertThat(zeynep.checkInSent()).isTrue();
			assertThat(zeynep.lastWorkoutOn()).isEqualTo(MONDAY.plusDays(5));
			var ahmet = report.rows().get(0);
			assertThat(ahmet.workouts()).isZero();
			assertThat(ahmet.checkInSent()).isFalse();
			assertThat(ahmet.lastWorkoutOn()).isNull();
		}

		@Test
		void shouldLeaveThePlanEmptyForAMemberWithoutOne() {
			var report = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(), Map.of(), Set.of(), List.of(), List.of(),
					Map.of());

			assertThat(report.rows()).allSatisfy(row -> assertThat(row.plannedDays()).isNull());
		}

		@Test
		void shouldNotShowAWorkoutAfterTheWeekAsItsLast() {
			var report = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(), Map.of(), Set.of(), List.of(), List.of(),
					Map.of(AHMET, MONDAY.plusDays(9)));

			assertThat(report.rows().get(0).lastWorkoutOn()).isNull();
		}
	}

	@Nested
	class Weights {

		@Test
		void shouldTakeTheWeeksLastWeightAgainstTheLastOneBefore() {
			var weights = List.of(weight(AHMET, MONDAY.minusDays(14), "84.0"), weight(AHMET, MONDAY.minusDays(7), "83.0"),
					weight(AHMET, MONDAY.plusDays(1), "82.6"), weight(AHMET, MONDAY.plusDays(6), "82.2"),
					weight(AHMET, MONDAY.plusDays(8), "81.0"));

			var row = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(), Map.of(), Set.of(), weights, List.of(),
					Map.of()).rows().get(0);

			assertThat(row.weightKg()).isEqualByComparingTo("82.2");
			assertThat(row.weightChangeKg()).isEqualByComparingTo("-0.8");
		}

		@Test
		void shouldHaveNoChangeWithoutAWeightBeforeOrDuringTheWeek() {
			var onlyBefore = List.of(weight(ZEYNEP, MONDAY.minusDays(3), "60.0"));
			var onlyDuring = List.of(weight(AHMET, MONDAY.plusDays(2), "80.0"));
			var rows = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(), Map.of(), Set.of(),
					java.util.stream.Stream.concat(onlyBefore.stream(), onlyDuring.stream()).toList(), List.of(), Map.of()).rows();

			assertThat(rows.get(0).weightKg()).isEqualByComparingTo("80.0");
			assertThat(rows.get(0).weightChangeKg()).isNull();
			assertThat(rows.get(1).weightKg()).isNull();
			assertThat(rows.get(1).weightChangeKg()).isNull();
		}
	}

	@Nested
	class Records {

		@Test
		void shouldCountOnlyExercisesThatBeatAnEarlierBest() {
			var bests = List.of(best(AHMET, "100", "105"), best(AHMET, "80", "80"), best(AHMET, null, "60"),
					best(AHMET, "90", null), best(ZEYNEP, "40", "42.5"));

			var report = WeeklyReportCalculator.build(MONDAY, MEMBERS, Map.of(AHMET, 2L), Map.of(), Set.of(ZEYNEP),
					List.of(), bests, Map.of());

			assertThat(report.rows().get(0).records()).isEqualTo(1);
			assertThat(report.rows().get(1).records()).isEqualTo(1);
			assertThat(report.totals().records()).isEqualTo(2);
			assertThat(report.totals().members()).isEqualTo(2);
			assertThat(report.totals().workouts()).isEqualTo(2);
			assertThat(report.totals().checkIns()).isEqualTo(1);
			assertThat(report.totals().idle()).isEqualTo(1);
		}
	}
}
