package com.s2000coaching.web.dto;

import java.time.LocalDate;
import java.util.UUID;

/** What the coach's student list sorts and filters by. Dates are null when there is nothing on record. */
public record MemberOverviewResponse(UUID memberId, LocalDate lastWorkoutOn, LocalDate membershipEndsOn,
		boolean hasTrainingPlan, boolean hasNutritionPlan) {
}
