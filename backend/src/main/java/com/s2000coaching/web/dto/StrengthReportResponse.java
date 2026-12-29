package com.s2000coaching.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Every active member's estimated one-rep maxes, now and before: per exercise the best of the last {@code days} days
 * and the best of the {@code days} days before those. Either is null when the exercise was not done then.
 */
public record StrengthReportResponse(int days, LocalDate previousFrom, LocalDate recentFrom, LocalDate to,
		List<Row> members) {

	public record Row(UUID memberId, String fullName, List<Lift> lifts) {
	}

	public record Lift(UUID exerciseId, String exerciseName, BigDecimal previousKg, BigDecimal recentKg,
			LocalDate lastOn) {
	}
}
