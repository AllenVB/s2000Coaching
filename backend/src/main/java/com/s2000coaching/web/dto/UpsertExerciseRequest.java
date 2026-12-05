package com.s2000coaching.web.dto;

import com.s2000coaching.domain.MuscleGroup;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * {@code muscleShares} splits the exercise's work between muscles for the muscle map, in steps of 5 that add up to
 * 100. Left out (null) it stays as it is; an empty list clears it, and the name or coarse group is used instead.
 */
public record UpsertExerciseRequest(
		@NotBlank @Size(max = 120) String name,
		MuscleGroup muscleGroup,
		@Size(max = 500) String videoUrl,
		@Size(max = 2000) String note,
		@Size(max = 17) List<@NotNull @Valid MuscleShareEntry> muscleShares) {

	/** Without muscles: they stay as they are. */
	public UpsertExerciseRequest(String name, MuscleGroup muscleGroup, String videoUrl, String note) {
		this(name, muscleGroup, videoUrl, note, null);
	}
}
