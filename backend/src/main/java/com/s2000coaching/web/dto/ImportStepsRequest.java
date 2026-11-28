package com.s2000coaching.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/** Step counts the app read from the phone's health app, one per day. */
public record ImportStepsRequest(@NotNull @Size(max = 32) List<@Valid Day> days) {

	public record Day(@NotNull LocalDate date, @Min(0) @Max(200000) int steps) {
	}
}
