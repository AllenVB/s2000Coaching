package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * {@code primaryMuscles} and {@code secondaryMuscles} name what the exercise works for the muscle map. Left out
 * (null) they stay as they are; an empty list clears them, and the coarse group is used instead.
 */
public record UpsertExerciseRequest(
		@NotBlank @Size(max = 120) String name,
		MuscleGroup muscleGroup,
		@Size(max = 500) String videoUrl,
		@Size(max = 2000) String note,
		@Size(max = 17) List<@NotNull Muscle> primaryMuscles,
		@Size(max = 17) List<@NotNull Muscle> secondaryMuscles) {

	/** Without muscles: they stay as they are. */
	public UpsertExerciseRequest(String name, MuscleGroup muscleGroup, String videoUrl, String note) {
		this(name, muscleGroup, videoUrl, note, null, null);
	}
}
