package com.s2000coaching.web.dto;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * One set the member recorded. The exercise's name travels with it because every screen that
 * shows a set wants to name it, and resolving the id against the plan on the client only works
 * while the plan still holds that exercise.
 */
public record SetLogResponse(UUID planExerciseId, String exerciseName, int setNumber, int reps,
		BigDecimal weightKg, BigDecimal rpe) {
}
