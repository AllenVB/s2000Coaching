package com.s2000coaching.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * The coach's weekly report: one row per active member for a Monday-to-Sunday week.
 *
 * @param weekStart the week's Monday
 * @param weekEnd   the week's Sunday
 */
public record WeeklyReportResponse(LocalDate weekStart, LocalDate weekEnd, Totals totals, List<Row> rows) {

	/**
	 * @param members  active members in the report
	 * @param workouts workouts logged by all of them that week
	 * @param checkIns members who sent that week's check-in
	 * @param records  new personal records (exercises whose best estimated 1RM went up that week)
	 * @param idle     members with no workout that week
	 */
	public record Totals(int members, int workouts, int checkIns, int records, int idle) {
	}

	/**
	 * @param plannedDays    days in the active plan the coach wrote; null without one
	 * @param weightKg       the week's last weight; null when none was entered that week
	 * @param weightChangeKg that weight against the last one before the week; null when either is missing
	 * @param records        exercises whose best estimated 1RM went up that week
	 * @param lastWorkoutOn  the newest workout up to the week's end, to see how long someone has been away
	 */
	public record Row(UUID memberId, String fullName, int workouts, Integer plannedDays, boolean checkInSent,
			BigDecimal weightKg, BigDecimal weightChangeKg, int records, LocalDate lastWorkoutOn) {
	}
}
