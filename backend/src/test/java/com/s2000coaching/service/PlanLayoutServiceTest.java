package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.MealItemRepository;
import com.s2000coaching.repository.MealRepository;
import com.s2000coaching.repository.NutritionPlanRepository;
import com.s2000coaching.repository.TrainingPlanDayRepository;
import com.s2000coaching.repository.TrainingPlanExerciseRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.web.dto.PlanLayoutRequest;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

class PlanLayoutServiceTest {

	private TrainingPlanRepository plans;
	private TrainingPlanDayRepository days;
	private TrainingPlanExerciseRepository exercises;
	private PlanLayoutService service;
	private TrainingPlan plan;
	private TrainingPlanDay dayOne;
	private TrainingPlanDay dayTwo;
	private TrainingPlanExercise squat;
	private TrainingPlanExercise bench;
	private TrainingPlanExercise row;

	@BeforeEach
	void setUp() {
		plans = mock(TrainingPlanRepository.class);
		days = mock(TrainingPlanDayRepository.class);
		exercises = mock(TrainingPlanExerciseRepository.class);
		service = new PlanLayoutService(plans, days, exercises, mock(NutritionPlanRepository.class),
				mock(MealRepository.class), mock(MealItemRepository.class));
		plan = new TrainingPlan(UUID.randomUUID(), null, "PPL", null, false, Instant.now());
		dayOne = new TrainingPlanDay(UUID.randomUUID(), plan, 1, "Gün 1", null);
		dayTwo = new TrainingPlanDay(UUID.randomUUID(), plan, 2, "Gün 2", null);
		plan.getDays().add(dayOne);
		plan.getDays().add(dayTwo);
		squat = exercise(dayOne, "Squat", 1);
		bench = exercise(dayOne, "Bench", 2);
		row = exercise(dayTwo, "Row", 1);
		when(plans.findById(plan.getId())).thenReturn(Optional.of(plan));
	}

	private static TrainingPlanExercise exercise(TrainingPlanDay day, String name, int order) {
		TrainingPlanExercise planExercise = new TrainingPlanExercise(UUID.randomUUID(), day,
				new Exercise(UUID.randomUUID(), name, MuscleGroup.BACAK, null, null, Instant.now()), order, 3, "8", null,
				null, null);
		day.getExercises().add(planExercise);
		return planExercise;
	}

	@Test
	void shouldSwapTheDaysAndMoveAnExerciseToTheOtherDayInTheGivenOrder() {
		service.arrangeTraining(plan.getId(), new PlanLayoutRequest(List.of(
				new PlanLayoutRequest.Day(dayTwo.getId(), List.of(bench.getId(), row.getId())),
				new PlanLayoutRequest.Day(dayOne.getId(), List.of(squat.getId())))));

		InOrder order = inOrder(days, exercises);
		order.verify(days).reorder(dayTwo.getId(), 1);
		order.verify(exercises).place(bench.getId(), dayTwo, 1);
		order.verify(exercises).place(row.getId(), dayTwo, 2);
		order.verify(days).reorder(dayOne.getId(), 2);
		order.verify(exercises).place(squat.getId(), dayOne, 1);
	}

	@Test
	void shouldRefuseALayoutThatLeavesOutAnExercise() {
		assertThatThrownBy(() -> service.arrangeTraining(plan.getId(), new PlanLayoutRequest(List.of(
				new PlanLayoutRequest.Day(dayOne.getId(), List.of(squat.getId())),
				new PlanLayoutRequest.Day(dayTwo.getId(), List.of(row.getId()))))))
				.isInstanceOf(BadRequestException.class);
		verify(exercises, never()).place(any(), any(), anyInt());
	}

	@Test
	void shouldRefuseALayoutThatBringsInAnotherPlansExerciseOrRepeatsOne() {
		UUID foreign = UUID.randomUUID();
		assertThatThrownBy(() -> service.arrangeTraining(plan.getId(), new PlanLayoutRequest(List.of(
				new PlanLayoutRequest.Day(dayOne.getId(), List.of(squat.getId(), bench.getId(), foreign)),
				new PlanLayoutRequest.Day(dayTwo.getId(), List.of(row.getId()))))))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.arrangeTraining(plan.getId(), new PlanLayoutRequest(List.of(
				new PlanLayoutRequest.Day(dayOne.getId(), List.of(squat.getId(), bench.getId())),
				new PlanLayoutRequest.Day(dayTwo.getId(), List.of(row.getId(), squat.getId()))))))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldRefuseALayoutWithAMissingOrUnknownDay() {
		assertThatThrownBy(() -> service.arrangeTraining(plan.getId(), new PlanLayoutRequest(List.of(
				new PlanLayoutRequest.Day(dayOne.getId(), List.of(squat.getId(), bench.getId(), row.getId()))))))
				.isInstanceOf(BadRequestException.class);
		verify(days, never()).reorder(any(), anyInt());
	}

	@Test
	void shouldAcceptTheSameSetInAnyOrderAndNothingElse() {
		UUID a = UUID.randomUUID();
		UUID b = UUID.randomUUID();
		PlanLayoutService.requireSameSet(Set.of(a, b), List.of(b, a), "x");
		assertThatThrownBy(() -> PlanLayoutService.requireSameSet(Set.of(a, b), List.of(a), "x"))
				.isInstanceOf(BadRequestException.class);
		assertThat(Set.of(a)).hasSize(1);
	}
}
