package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Muscle;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * A member's effective sets per muscle week by week (Monday to Sunday), oldest first, the current week last and
 * counted so far. A muscle not worked in a week is left out of its {@code sets}.
 */
public record MuscleWeeksResponse(List<Week> weeks) {

	public record Week(LocalDate from, LocalDate to, long workouts, Map<Muscle, Double> sets) {
	}
}
