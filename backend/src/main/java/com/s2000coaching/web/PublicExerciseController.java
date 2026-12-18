package com.s2000coaching.web;

import com.s2000coaching.service.ExerciseService;
import com.s2000coaching.web.dto.PublicExerciseResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The exercise catalogue without signing in, so a visitor can try the app's programme builder before opening an
 * account. Read only, and no personal data: names and muscle groups only (see {@link PublicExerciseResponse}).
 */
@RestController
public class PublicExerciseController {

	private final ExerciseService exerciseService;

	public PublicExerciseController(ExerciseService exerciseService) {
		this.exerciseService = exerciseService;
	}

	@GetMapping("/api/public/exercises")
	public List<PublicExerciseResponse> exercises() {
		return exerciseService.listPublic();
	}
}
