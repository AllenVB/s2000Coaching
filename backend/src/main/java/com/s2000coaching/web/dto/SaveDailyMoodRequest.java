package com.s2000coaching.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Today's answer; the day is the server's, so a phone with a wrong clock cannot fill another day. */
public record SaveDailyMoodRequest(
		@NotNull @Min(1) @Max(5) Integer energy,
		@NotNull @Min(1) @Max(5) Integer sleep,
		@NotNull @Min(1) @Max(5) Integer motivation) {
}
