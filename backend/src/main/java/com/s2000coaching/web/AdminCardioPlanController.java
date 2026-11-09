package com.s2000coaching.web;

import com.s2000coaching.service.CardioPlanService;
import com.s2000coaching.web.dto.AssignPlanRequest;
import com.s2000coaching.web.dto.CardioPlanDtos;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Cardio plans for the coach: templates, each member's plans, saving a plan whole, copying to members. */
@RestController
public class AdminCardioPlanController {

	private final CardioPlanService service;

	public AdminCardioPlanController(CardioPlanService service) {
		this.service = service;
	}

	@GetMapping("/api/admin/cardio-plan-templates")
	public List<CardioPlanDtos.Plan> templates() {
		return service.listTemplates();
	}

	@PostMapping("/api/admin/cardio-plan-templates")
	public ResponseEntity<CardioPlanDtos.Plan> createTemplate(@Valid @RequestBody CardioPlanDtos.CreatePlan request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.createTemplate(request.name()));
	}

	@GetMapping("/api/admin/members/{memberId}/cardio-plans")
	public List<CardioPlanDtos.Plan> forMember(@PathVariable UUID memberId) {
		return service.listForMember(memberId);
	}

	/** {@code templateId} copies that template's sessions; without one the plan starts empty. */
	@PostMapping("/api/admin/members/{memberId}/cardio-plans")
	public ResponseEntity<CardioPlanDtos.Plan> createForMember(@PathVariable UUID memberId,
			@RequestParam(required = false) UUID templateId, @Valid @RequestBody CardioPlanDtos.CreatePlan request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(service.createForMember(memberId, request.name(), templateId));
	}

	@PutMapping("/api/admin/cardio-plans/{planId}")
	public CardioPlanDtos.Plan update(@PathVariable UUID planId, @Valid @RequestBody CardioPlanDtos.UpsertPlan request) {
		return service.update(planId, request);
	}

	@PostMapping("/api/admin/cardio-plans/{planId}/activation")
	public CardioPlanDtos.Plan activate(@PathVariable UUID planId) {
		return service.activate(planId);
	}

	@PostMapping("/api/admin/cardio-plans/{planId}/assignments")
	public Map<String, Integer> assign(@PathVariable UUID planId, @Valid @RequestBody AssignPlanRequest request) {
		return Map.of("assigned", service.assignCopies(planId, request.memberIds()));
	}

	@DeleteMapping("/api/admin/cardio-plans/{planId}")
	public ResponseEntity<Void> delete(@PathVariable UUID planId) {
		service.delete(planId);
		return ResponseEntity.noContent().build();
	}
}
