package com.s2000coaching.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * A training plan's whole arrangement after a drag: every day in its new order, each with every exercise it now holds
 * in its new order. Exercises may move from one day to another; nothing is added or removed this way.
 */
public record PlanLayoutRequest(@NotNull @Size(min = 1, max = 7) List<@Valid @NotNull Day> days) {

	public record Day(@NotNull UUID dayId, @NotNull @Size(max = 60) List<@NotNull UUID> exerciseIds) {
	}
}
