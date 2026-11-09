package com.s2000coaching.service;

import com.s2000coaching.domain.Meal;
import com.s2000coaching.domain.MealItem;
import com.s2000coaching.domain.NutritionPlan;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MealItemRepository;
import com.s2000coaching.repository.MealRepository;
import com.s2000coaching.repository.NutritionPlanRepository;
import com.s2000coaching.repository.TrainingPlanDayRepository;
import com.s2000coaching.repository.TrainingPlanExerciseRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.web.dto.MealLayoutRequest;
import com.s2000coaching.web.dto.NutritionPlanResponse;
import com.s2000coaching.web.dto.PlanLayoutRequest;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Applies a drag-and-drop rearrangement of a plan in one go. The editor sends the whole arrangement it now shows; this
 * checks that it is exactly the plan's own days and exercises (or meals and items), each once, so a stale screen or a
 * forged request can neither lose nor steal a row, and then writes the new order. Moving an exercise to another day
 * keeps its id, so sets the member already logged against it stay attached.
 */
@Service
public class PlanLayoutService {

	private final TrainingPlanRepository trainingPlans;
	private final TrainingPlanDayRepository trainingDays;
	private final TrainingPlanExerciseRepository trainingExercises;
	private final NutritionPlanRepository nutritionPlans;
	private final MealRepository meals;
	private final MealItemRepository mealItems;

	public PlanLayoutService(TrainingPlanRepository trainingPlans, TrainingPlanDayRepository trainingDays,
			TrainingPlanExerciseRepository trainingExercises, NutritionPlanRepository nutritionPlans,
			MealRepository meals, MealItemRepository mealItems) {
		this.trainingPlans = trainingPlans;
		this.trainingDays = trainingDays;
		this.trainingExercises = trainingExercises;
		this.nutritionPlans = nutritionPlans;
		this.meals = meals;
		this.mealItems = mealItems;
	}

	@Transactional
	public TrainingPlanResponse arrangeTraining(UUID planId, PlanLayoutRequest request) {
		TrainingPlan plan = trainingPlans.findById(planId).orElseThrow(() -> new NotFoundException("Program bulunamadı."));
		Map<UUID, TrainingPlanDay> days = byId(plan.getDays(), TrainingPlanDay::getId);
		Set<UUID> exercises = plan.getDays().stream().flatMap((day) -> day.getExercises().stream())
				.map(TrainingPlanExercise::getId).collect(Collectors.toSet());
		requireSameSet(days.keySet(), request.days().stream().map(PlanLayoutRequest.Day::dayId).toList(),
				"Gün listesi programla uyuşmuyor; sayfayı yenileyip tekrar dene.");
		requireSameSet(exercises, request.days().stream().flatMap((day) -> day.exerciseIds().stream()).toList(),
				"Hareket listesi programla uyuşmuyor; sayfayı yenileyip tekrar dene.");

		plan.setUpdatedAt(Instant.now());
		int dayOrder = 1;
		for (PlanLayoutRequest.Day wanted : request.days()) {
			TrainingPlanDay day = days.get(wanted.dayId());
			trainingDays.reorder(day.getId(), dayOrder++);
			int order = 1;
			for (UUID exerciseId : wanted.exerciseIds()) {
				trainingExercises.place(exerciseId, day, order++);
			}
		}
		// The bulk updates cleared the session; read the plan back as it now is.
		return TrainingPlanMapper.toResponse(trainingPlans.findById(planId).orElseThrow());
	}

	@Transactional
	public NutritionPlanResponse arrangeNutrition(UUID planId, MealLayoutRequest request) {
		NutritionPlan plan = nutritionPlans.findById(planId)
				.orElseThrow(() -> new NotFoundException("Beslenme planı bulunamadı."));
		Map<UUID, Meal> mealsById = byId(plan.getMeals(), Meal::getId);
		Set<UUID> items = plan.getMeals().stream().flatMap((meal) -> meal.getItems().stream()).map(MealItem::getId)
				.collect(Collectors.toSet());
		requireSameSet(mealsById.keySet(), request.meals().stream().map(MealLayoutRequest.Meal::mealId).toList(),
				"Öğün listesi planla uyuşmuyor; sayfayı yenileyip tekrar dene.");
		requireSameSet(items, request.meals().stream().flatMap((meal) -> meal.itemIds().stream()).toList(),
				"Besin listesi planla uyuşmuyor; sayfayı yenileyip tekrar dene.");

		plan.setUpdatedAt(Instant.now());
		int mealOrder = 1;
		for (MealLayoutRequest.Meal wanted : request.meals()) {
			Meal meal = mealsById.get(wanted.mealId());
			meals.reorder(meal.getId(), mealOrder++);
			int order = 1;
			for (UUID itemId : wanted.itemIds()) {
				mealItems.place(itemId, meal, order++);
			}
		}
		return NutritionPlanResponse.from(nutritionPlans.findById(planId).orElseThrow());
	}

	private static <T> Map<UUID, T> byId(Collection<T> rows, Function<T, UUID> id) {
		Map<UUID, T> map = new HashMap<>();
		rows.forEach((row) -> map.put(id.apply(row), row));
		return map;
	}

	/** Each id of the plan exactly once, and nothing else. */
	static void requireSameSet(Set<UUID> expected, List<UUID> given, String message) {
		Set<UUID> seen = new HashSet<>();
		for (UUID id : given) {
			if (!seen.add(id) || !expected.contains(id)) {
				throw new BadRequestException(message);
			}
		}
		if (seen.size() != expected.size()) {
			throw new BadRequestException(message);
		}
	}
}
