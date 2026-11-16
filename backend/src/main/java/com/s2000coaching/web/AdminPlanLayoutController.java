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

	/** Quick revise: all target weights by {@code deltaKg} (e.g. 2.5) or by {@code percent} (e.g. 5), not both. */
	@PutMapping("/api/admin/training-plans/{planId}/weights")
	public TrainingPlanResponse adjustWeights(@PathVariable UUID planId, @Valid @RequestBody WeightAdjustRequest request) {
		return service.adjustWeights(planId, request.deltaKg(), request.percent());
	}

	public record WeightAdjustRequest(
			@jakarta.validation.constraints.DecimalMin("-50") @jakarta.validation.constraints.DecimalMax("50") java.math.BigDecimal deltaKg,
			@jakarta.validation.constraints.Min(-50) @jakarta.validation.constraints.Max(50) Integer percent) {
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
