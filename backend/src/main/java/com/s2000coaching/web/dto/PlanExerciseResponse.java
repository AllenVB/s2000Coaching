package com.s2000coaching.web.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * A prescribed exercise. {@code lastPerformed} carries what the member recorded in their most
 * recent session of this day, so the member area can show "geçen sefer" beside the target; it
 * is empty on the coach side. {@code setReps} is the rep target per set as the coach wrote them
 * (empty for an exercise written with one free-text reps), and {@code weightHistory} is the top
 * weight of each of the member's sessions of this exercise, oldest first — the "Antrenman 1–10"
 * strip is drawn from it.
 */
public record PlanExerciseResponse(
		UUID id,
		ExerciseResponse exercise,
		int displayOrder,
		int setCount,
		String reps,
		List<String> setReps,
		/** The kind of each set, as long as {@code setReps}: NORMAL, ISINMA, HISSETME, TUKENIS, BACKOFF or DROP. */
		List<String> setTypes,
		/** As long as {@code setReps}: each set's weight as a percentage of the working weight, null where none. */
		List<Integer> setWeightPercents,
		/** As long as {@code setReps}: how each DROP set drops, null for the other sets. */
		List<SetDrop> drops,
		/** Groups of consecutive sets done as clusters; empty when there are none. */
		List<SetCluster> clusters,
		/** Done back to back with the next exercise of the day (a superset). */
		boolean supersetWithNext,
		BigDecimal targetWeightKg,
		Integer restSeconds,
		String note,
		List<SetLogResponse> lastPerformed,
		List<WeightEntry> weightHistory) {
}
