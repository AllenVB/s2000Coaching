package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.ExerciseService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.TrainingPlanService;
import com.s2000coaching.service.WorkoutLogService;
import com.s2000coaching.web.dto.ExerciseResponse;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * Programmes a member writes for themself, next to the coach's plan: create, rename, delete, and the days and
 * exercises inside — exercises picked from the coach's catalogue. Logged like any plan, so they count on the muscle
 * map and in the records. The coach reads them at {@code /api/admin/members/{memberId}/own-training-plans}.
 */
@RestController
public class MemberOwnPlanController {

	private static final String AUTH = HttpHeaders.AUTHORIZATION;

	private final TrainingPlanService trainingPlanService;
	private final WorkoutLogService workoutLogService;
	private final ExerciseService exerciseService;
	private final MemberAuthService memberAuthService;

	public MemberOwnPlanController(TrainingPlanService trainingPlanService, WorkoutLogService workoutLogService,
			ExerciseService exerciseService, MemberAuthService memberAuthService) {
		this.trainingPlanService = trainingPlanService;
		this.workoutLogService = workoutLogService;
		this.exerciseService = exerciseService;
		this.memberAuthService = memberAuthService;
	}

	/** The catalogue to pick from. */
	@GetMapping("/api/member/exercises")
	public List<ExerciseResponse> exercises(@RequestHeader(value = AUTH, required = false) String authorization) {
		memberAuthService.requireMember(authorization);
		return exerciseService.list();
	}

	@GetMapping("/api/member/own-training-plans")
	public List<TrainingPlanResponse> list(@RequestHeader(value = AUTH, required = false) String authorization) {
		return workoutLogService.listOwnPlans(member(authorization).getId());
	}

	@PostMapping("/api/member/own-training-plans")
	public ResponseEntity<TrainingPlanResponse> create(@RequestHeader(value = AUTH, required = false) String authorization,
			@Valid @RequestBody UpsertTrainingPlanRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(trainingPlanService.createOwnPlan(member(authorization), request));
	}

	@PutMapping("/api/member/own-training-plans/{planId}")
	public TrainingPlanResponse update(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID planId, @Valid @RequestBody UpsertTrainingPlanRequest request) {
		return trainingPlanService.updateOwnPlan(member(authorization), planId, request);
	}

	@DeleteMapping("/api/member/own-training-plans/{planId}")
	public ResponseEntity<Void> delete(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID planId) {
		trainingPlanService.deleteOwnPlan(member(authorization), planId);
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/api/member/own-training-plans/{planId}/days")
	public TrainingPlanResponse addDay(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID planId, @Valid @RequestBody UpsertPlanDayRequest request) {
		return trainingPlanService.addOwnDay(member(authorization), planId, request);
	}

	@PutMapping("/api/member/own-training-plan-days/{dayId}")
	public TrainingPlanResponse updateDay(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID dayId, @Valid @RequestBody UpsertPlanDayRequest request) {
		return trainingPlanService.updateOwnDay(member(authorization), dayId, request);
	}

	@DeleteMapping("/api/member/own-training-plan-days/{dayId}")
	public TrainingPlanResponse deleteDay(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID dayId) {
		return trainingPlanService.deleteOwnDay(member(authorization), dayId);
	}

	@PostMapping("/api/member/own-training-plan-days/{dayId}/exercises")
	public TrainingPlanResponse addExercise(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID dayId, @Valid @RequestBody UpsertPlanExerciseRequest request) {
		return trainingPlanService.addOwnExercise(member(authorization), dayId, request);
	}

	@PutMapping("/api/member/own-training-plan-exercises/{planExerciseId}")
	public TrainingPlanResponse updateExercise(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID planExerciseId, @Valid @RequestBody UpsertPlanExerciseRequest request) {
		return trainingPlanService.updateOwnExercise(member(authorization), planExerciseId, request);
	}

	@DeleteMapping("/api/member/own-training-plan-exercises/{planExerciseId}")
	public TrainingPlanResponse deleteExercise(@RequestHeader(value = AUTH, required = false) String authorization,
			@PathVariable UUID planExerciseId) {
		return trainingPlanService.deleteOwnExercise(member(authorization), planExerciseId);
	}

	/** Read only for the coach. */
	@GetMapping("/api/admin/members/{memberId}/own-training-plans")
	public List<TrainingPlanResponse> ofMember(@PathVariable UUID memberId) {
		return trainingPlanService.listOwnPlansAsCoach(memberId);
	}

	private Member member(String authorization) {
		return memberAuthService.requireMember(authorization);
	}
}
