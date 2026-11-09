package com.s2000coaching.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * A nutrition plan's whole arrangement after a drag: every meal and supplement block in its new order, each with every
 * item it now holds in its new order. Items may move between blocks of the same plan; nothing is added or removed.
 */
public record MealLayoutRequest(@NotNull @Size(min = 1, max = 60) List<@Valid @NotNull Meal> meals) {

	public record Meal(@NotNull UUID mealId, @NotNull @Size(max = 60) List<@NotNull UUID> itemIds) {
	}
}
