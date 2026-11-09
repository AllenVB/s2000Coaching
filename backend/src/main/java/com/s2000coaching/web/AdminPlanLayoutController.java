package com.s2000coaching.web;

import com.s2000coaching.service.PlanLayoutService;
import com.s2000coaching.web.dto.MealLayoutRequest;
import com.s2000coaching.web.dto.NutritionPlanResponse;
import com.s2000coaching.web.dto.PlanLayoutRequest;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Drag-and-drop in the plan editors: the new arrangement of a plan, saved in one request (coach only). */
@RestController
public class AdminPlanLayoutController {

	private final PlanLayoutService service;

	public AdminPlanLayoutController(PlanLayoutService service) {
		this.service = service;
	}

	@PutMapping("/api/admin/training-plans/{planId}/layout")
	public TrainingPlanResponse arrangeTraining(@PathVariable UUID planId, @Valid @RequestBody PlanLayoutRequest request) {
		return service.arrangeTraining(planId, request);
	}

	@PutMapping("/api/admin/nutrition-plans/{planId}/layout")
	public NutritionPlanResponse arrangeNutrition(@PathVariable UUID planId,
			@Valid @RequestBody MealLayoutRequest request) {
		return service.arrangeNutrition(planId, request);
	}
}
