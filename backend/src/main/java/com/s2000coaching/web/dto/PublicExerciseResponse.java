package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.MuscleGroup;
import java.util.UUID;

/**
 * An exercise as a visitor sees it in the app's programme builder: the name and the muscle group, nothing more. The
 * coach's notes, videos and images stay for members.
 */
public record PublicExerciseResponse(UUID id, String name, MuscleGroup muscleGroup) {

	public static PublicExerciseResponse from(Exercise exercise) {
		return new PublicExerciseResponse(exercise.getId(), exercise.getName(), exercise.getMuscleGroup());
	}
}
