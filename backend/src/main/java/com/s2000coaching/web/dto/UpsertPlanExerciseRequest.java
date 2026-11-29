package com.s2000coaching.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * The exercise is named either by {@code exerciseId} (one already in the catalogue) or by
 * {@code exerciseName} (typed by the coach; found or created in the catalogue). Either
 * {@code setReps} (the rep target of each set, up to ten — none beyond the first required)
 * or the older {@code setCount} with a free-text {@code reps} ("8-10", "AMRAP"). When
 * {@code setReps} is given it wins, and the other two are derived from it.
 */
public record UpsertPlanExerciseRequest(
		UUID exerciseId,
		@Size(max = 120) String exerciseName,
		@Min(1) @Max(20) Integer setCount,
		@Size(max = 40) String reps,
		@Size(max = 10) List<@Size(max = 16) String> setReps,
		/** The kind of each set, in the same order: NORMAL, ISINMA, HISSETME, TUKENIS, BACKOFF, DROP; blank or missing = NORMAL. */
		@Size(max = 10) List<@Size(max = 12) String> setTypes,
		@DecimalMin("0.0") @DecimalMax("999.0") BigDecimal targetWeightKg,
		@Min(0) @Max(900) Integer restSeconds,
		@Size(max = 2000) String note,
		/** For each set in order: how a DROP set drops; null for the other sets. */
		@Size(max = 10) List<SetDrop> drops,
		/** Groups of consecutive sets done as clusters. */
		@Size(max = 5) List<SetCluster> clusters,
		/** Done back to back with the next exercise of the day (a superset). */
		Boolean supersetWithNext,
		/** For each set in order: its weight as a percentage of the working weight (1-200), or null for none. */
		@Size(max = 10) List<Integer> setWeightPercents) {

	/** Without per-set weight percentages (callers from before they existed). */
	public UpsertPlanExerciseRequest(UUID exerciseId, String exerciseName, Integer setCount, String reps,
			List<String> setReps, List<String> setTypes, BigDecimal targetWeightKg, Integer restSeconds, String note,
			List<SetDrop> drops, List<SetCluster> clusters, Boolean supersetWithNext) {
		this(exerciseId, exerciseName, setCount, reps, setReps, setTypes, targetWeightKg, restSeconds, note, drops,
				clusters, supersetWithNext, null);
	}

	/** Most sets one exercise can have. */
	public static final int MAX_SETS = 10;

	/** Without drops, clusters or a superset (callers from before those existed). */
	public UpsertPlanExerciseRequest(UUID exerciseId, String exerciseName, Integer setCount, String reps,
			List<String> setReps, List<String> setTypes, BigDecimal targetWeightKg, Integer restSeconds, String note) {
		this(exerciseId, exerciseName, setCount, reps, setReps, setTypes, targetWeightKg, restSeconds, note, null, null,
				null, null);
	}

	/** The legacy shape: a set count and one free-text reps for all of them. */
	public UpsertPlanExerciseRequest(UUID exerciseId, Integer setCount, String reps, BigDecimal targetWeightKg,
			Integer restSeconds, String note) {
		this(exerciseId, null, setCount, reps, null, null, targetWeightKg, restSeconds, note, null, null, null, null);
	}

	/** Per-set reps with every set a working set (callers from before set kinds). */
	public UpsertPlanExerciseRequest(UUID exerciseId, String exerciseName, Integer setCount, String reps,
			List<String> setReps, BigDecimal targetWeightKg, Integer restSeconds, String note) {
		this(exerciseId, exerciseName, setCount, reps, setReps, null, targetWeightKg, restSeconds, note, null, null, null,
				null);
	}
}
