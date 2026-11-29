package com.s2000coaching.service;

import com.s2000coaching.domain.MealKind;
import com.s2000coaching.domain.NutritionDayType;
import com.s2000coaching.domain.PlanSnapshot;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.PlanSnapshotRepository;
import com.s2000coaching.web.dto.CardioPlanDtos;
import com.s2000coaching.web.dto.NutritionPlanResponse;
import com.s2000coaching.web.dto.PlanDayResponse;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertMealItemRequest;
import com.s2000coaching.web.dto.UpsertMealRequest;
import com.s2000coaching.web.dto.UpsertNutritionPlanRequest;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * "Bu sürümü geri yükle": a day from a plan's history comes back as a new plan beside the current one, named
 * "<name> · dd.MM.yyyy". It is built through the editors' own service methods, so every rule they enforce holds.
 * For a student it is not made active: what the student sees changes only when the coach presses "Aktif yap".
 */
@Service
public class PlanRestoreService {

	private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd.MM.yyyy");
	private static final int MAX_NAME = 120;

	private final PlanSnapshotRepository snapshots;
	private final TrainingPlanService training;
	private final NutritionPlanService nutrition;
	private final CardioPlanService cardio;
	private final ObjectMapper objectMapper;
	private final jakarta.persistence.EntityManager entityManager;

	public PlanRestoreService(PlanSnapshotRepository snapshots, TrainingPlanService training,
			NutritionPlanService nutrition, CardioPlanService cardio, ObjectMapper objectMapper,
			jakarta.persistence.EntityManager entityManager) {
		this.entityManager = entityManager;
		this.snapshots = snapshots;
		this.training = training;
		this.nutrition = nutrition;
		this.cardio = cardio;
		this.objectMapper = objectMapper;
	}

	@Transactional
	public Object restore(UUID snapshotId) {
		PlanSnapshot snapshot = snapshots.findById(snapshotId)
				.orElseThrow(() -> new NotFoundException("Plan geçmişi bulunamadı."));
		JsonNode plan = objectMapper.readTree(snapshot.getContent());
		String name = restoredName(snapshot.getPlanName(), snapshot.getTakenOn());
		UUID memberId = snapshot.getMemberId();
		return switch (snapshot.getKind()) {
			case "TRAINING" -> restoreTraining(plan, name, memberId);
			case "NUTRITION" -> restoreNutrition(plan, name, memberId);
			case "CARDIO" -> restoreCardio(plan, name, memberId);
			default -> throw new IllegalStateException("Unknown plan kind " + snapshot.getKind());
		};
	}

	/** "PPL Kasım" taken on 16 Nov 2026 → "PPL Kasım · 16.11.2026", cut so it fits the 120-character name. */
	static String restoredName(String name, LocalDate takenOn) {
		String suffix = " · " + takenOn.format(DAY);
		String base = name.trim();
		if (base.length() + suffix.length() > MAX_NAME) {
			base = base.substring(0, MAX_NAME - suffix.length()).trim();
		}
		return base + suffix;
	}

	private TrainingPlanResponse restoreTraining(JsonNode plan, String name, UUID memberId) {
		UUID previouslyActive = memberId == null ? null
				: training.listForMember(memberId).stream().filter(TrainingPlanResponse::active)
						.map(TrainingPlanResponse::id).findFirst().orElse(null);
		var request = new UpsertTrainingPlanRequest(name, text(plan, "note"));
		TrainingPlanResponse created = memberId == null ? training.createTemplate(request, true)
				: training.createForMember(memberId, request, null, true);
		// New days and meals reach the database at the next flush; the editors' methods look them up by id.
		entityManager.flush();
		// A new plan comes with one empty day; it becomes the first restored day.
		UUID seededDay = created.days().getFirst().id();
		List<JsonNode> days = sorted(plan.path("days"), "dayOrder");
		for (int index = 0; index < days.size(); index += 1) {
			JsonNode day = days.get(index);
			var dayRequest = new UpsertPlanDayRequest(text(day, "name"), text(day, "note"));
			UUID dayId;
			if (index == 0) {
				training.updateDay(seededDay, dayRequest);
				dayId = seededDay;
			} else {
				dayId = training.addDay(created.id(), dayRequest).days().stream()
						.max(Comparator.comparingInt(PlanDayResponse::dayOrder)).orElseThrow().id();
				entityManager.flush();
			}
			for (JsonNode exercise : sorted(day.path("exercises"), "displayOrder")) {
				training.addExercise(dayId, new UpsertPlanExerciseRequest(null, text(exercise.path("exercise"), "name"),
						integer(exercise, "setCount"), text(exercise, "reps"), strings(exercise, "setReps"),
						strings(exercise, "setTypes"), decimal(exercise, "targetWeightKg"), integer(exercise, "restSeconds"), text(exercise, "note"),
						drops(exercise), clusters(exercise), exercise.path("supersetWithNext").asBoolean(false),
						weightPercents(exercise)));
			}
		}
		if (previouslyActive != null) {
			training.activatePlan(previouslyActive);
		}
		// The activation is a bulk update the loaded plans do not see; read them again from the database.
		entityManager.flush();
		entityManager.clear();
		return memberId == null ? training.listTemplates().stream().filter(p -> p.id().equals(created.id())).findFirst().orElseThrow()
				: training.listForMember(memberId).stream().filter(p -> p.id().equals(created.id())).findFirst().orElseThrow();
	}

	private NutritionPlanResponse restoreNutrition(JsonNode plan, String name, UUID memberId) {
		UUID previouslyActive = memberId == null ? null
				: nutrition.listForMember(memberId).stream().filter(NutritionPlanResponse::active)
						.map(NutritionPlanResponse::id).findFirst().orElse(null);
		var request = new UpsertNutritionPlanRequest(name, text(plan, "note"), integer(plan, "targetCalories"),
				integer(plan, "targetProteinG"), integer(plan, "targetCarbsG"), integer(plan, "targetFatG"),
				decimal(plan, "waterLiters"), integer(plan, "restTargetCalories"), integer(plan, "restTargetProteinG"),
				integer(plan, "restTargetCarbsG"), integer(plan, "restTargetFatG"));
		NutritionPlanResponse created = memberId == null ? nutrition.createTemplate(request, true)
				: nutrition.createForMember(memberId, request, null, true);
		entityManager.flush();
		for (JsonNode meal : sorted(plan.path("meals"), "displayOrder")) {
			var mealRequest = new UpsertMealRequest(text(meal, "name"), text(meal, "timeHint"), text(meal, "note"),
					MealKind.valueOf(text(meal, "kind")), NutritionDayType.valueOf(text(meal, "dayType")));
			UUID mealId = nutrition.addMeal(created.id(), mealRequest).meals().stream()
					.max(Comparator.comparingInt(com.s2000coaching.web.dto.MealResponse::displayOrder)).orElseThrow().id();
			entityManager.flush();
			for (JsonNode item : sorted(meal.path("items"), "displayOrder")) {
				nutrition.addItem(mealId, new UpsertMealItemRequest(text(item, "name"), text(item, "amount"),
						integer(item, "calories"), integer(item, "proteinG"), integer(item, "carbsG"), integer(item, "fatG"),
						text(item, "note")));
			}
		}
		if (previouslyActive != null) {
			nutrition.activatePlan(previouslyActive);
		}
		// The activation is a bulk update the loaded plans do not see; read them again from the database.
		entityManager.flush();
		entityManager.clear();
		return memberId == null ? nutrition.listTemplates().stream().filter(p -> p.id().equals(created.id())).findFirst().orElseThrow()
				: nutrition.listForMember(memberId).stream().filter(p -> p.id().equals(created.id())).findFirst().orElseThrow();
	}

	private CardioPlanDtos.Plan restoreCardio(JsonNode plan, String name, UUID memberId) {
		UUID previouslyActive = memberId == null ? null
				: cardio.listForMember(memberId).stream().filter(CardioPlanDtos.Plan::active)
						.map(CardioPlanDtos.Plan::id).findFirst().orElse(null);
		CardioPlanDtos.Plan created = memberId == null ? cardio.createTemplate(name) : cardio.createForMember(memberId, name, null);
		entityManager.flush();
		List<CardioPlanDtos.Session> sessions = new ArrayList<>();
		for (JsonNode session : plan.path("sessions")) {
			sessions.add(new CardioPlanDtos.Session(null, text(session, "dayLabel"), text(session, "activity"),
					integer(session, "durationMinutes"), text(session, "intensity"), text(session, "target"),
					text(session, "note")));
		}
		CardioPlanDtos.Plan restored = cardio.update(created.id(), new CardioPlanDtos.UpsertPlan(name, text(plan, "note"), sessions));
		if (previouslyActive != null) {
			cardio.activate(previouslyActive);
			entityManager.flush();
			entityManager.clear();
			return cardio.listForMember(memberId).stream().filter(p -> p.id().equals(created.id())).findFirst().orElseThrow();
		}
		return restored;
	}

	private static List<JsonNode> sorted(JsonNode array, String orderField) {
		return StreamSupport.stream(array.spliterator(), false)
				.sorted(Comparator.comparingInt(node -> node.path(orderField).asInt()))
				.toList();
	}

	private static String text(JsonNode node, String field) {
		JsonNode value = node.path(field);
		return value.isMissingNode() || value.isNull() ? null : value.asString();
	}

	private static Integer integer(JsonNode node, String field) {
		JsonNode value = node.path(field);
		return value.isNumber() ? value.asInt() : null;
	}

	private static BigDecimal decimal(JsonNode node, String field) {
		JsonNode value = node.path(field);
		return value.isNumber() ? value.decimalValue() : null;
	}

	private static List<String> strings(JsonNode node, String field) {
		JsonNode value = node.path(field);
		if (!value.isArray() || value.isEmpty()) {
			return null;
		}
		return StreamSupport.stream(value.spliterator(), false).map(JsonNode::asString).toList();
	}

	/** The drop of each set from a snapshot; snapshots from before drop sets have none. */
	private static List<com.s2000coaching.web.dto.SetDrop> drops(JsonNode exercise) {
		if (!exercise.path("drops").isArray()) {
			return null;
		}
		List<com.s2000coaching.web.dto.SetDrop> result = new ArrayList<>();
		for (JsonNode drop : exercise.path("drops")) {
			result.add(drop.isObject()
					? new com.s2000coaching.web.dto.SetDrop(integer(drop, "count"), text(drop, "reps"), integer(drop, "percent"))
					: null);
		}
		return result;
	}

	/** The clusters from a snapshot; snapshots from before clusters have none. */
	private static List<com.s2000coaching.web.dto.SetCluster> clusters(JsonNode exercise) {
		List<com.s2000coaching.web.dto.SetCluster> result = new ArrayList<>();
		for (JsonNode cluster : exercise.path("clusters")) {
			result.add(new com.s2000coaching.web.dto.SetCluster(cluster.path("fromSet").asInt(), cluster.path("toSet").asInt(),
					integer(cluster, "restSeconds"), integer(cluster, "repStep")));
		}
		return result;
	}

	/** Each set's weight percentage from a snapshot; snapshots from before them have none. */
	private static List<Integer> weightPercents(JsonNode exercise) {
		if (!exercise.path("setWeightPercents").isArray()) {
			return null;
		}
		List<Integer> result = new ArrayList<>();
		for (JsonNode percent : exercise.path("setWeightPercents")) {
			result.add(percent.isNumber() ? percent.asInt() : null);
		}
		return result;
	}
}
