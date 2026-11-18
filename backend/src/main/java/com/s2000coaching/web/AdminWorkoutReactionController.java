package com.s2000coaching.web;

import com.s2000coaching.service.WorkoutReactionService;
import com.s2000coaching.web.dto.WorkoutLogResponse;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The coach's reaction and/or one-line comment on a logged workout; both empty takes it back. */
@RestController
public class AdminWorkoutReactionController {

	private final WorkoutReactionService reactions;

	public AdminWorkoutReactionController(WorkoutReactionService reactions) {
		this.reactions = reactions;
	}

	@PutMapping("/api/admin/workout-logs/{workoutLogId}/reaction")
	public WorkoutLogResponse react(@PathVariable UUID workoutLogId, @RequestBody ReactionRequest request) {
		return reactions.react(workoutLogId, request.reaction(), request.comment());
	}

	public record ReactionRequest(String reaction, String comment) {
	}
}
