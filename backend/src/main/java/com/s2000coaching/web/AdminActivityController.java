package com.s2000coaching.web;

import com.s2000coaching.service.CoachActivityService;
import com.s2000coaching.web.dto.CoachActivityResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The coach's activity panel. Behind the {@code /api/admin/**} gate like every other management
 * route, so it needs a coach session; members' training data never leaves that gate.
 */
@RestController
public class AdminActivityController {

	private final CoachActivityService coachActivityService;

	public AdminActivityController(CoachActivityService coachActivityService) {
		this.coachActivityService = coachActivityService;
	}

	@GetMapping("/api/admin/activity")
	public List<CoachActivityResponse> recent(@RequestParam(defaultValue = "25") int limit) {
		return coachActivityService.recent(limit);
	}
}
