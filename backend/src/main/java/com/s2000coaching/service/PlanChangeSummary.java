package com.s2000coaching.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import tools.jackson.databind.JsonNode;

/**
 * "Planını güncelledim": what changed between two versions of a plan (as the API returns it), in the coach's words to
 * the member, one line per change. Compared by name — a day, an exercise, a meal, a food, a session — so a rename reads
 * as one thing gone and one new, which is also how a member would see it. Pure, so it is tested without a database.
 */
public final class PlanChangeSummary {

	static final int MAX_LINES = 15;
	private static final Map<String, String> SET_KIND_LABELS = Map.of("ISINMA", "ısınma", "HISSETME", "hissetme",
			"TUKENIS", "tükeniş", "BACKOFF", "backoff", "DROP", "drop");

	private PlanChangeSummary() {
	}

	/** {@code before} null: a plan the member has not been told about yet. */
	public static String describe(String kind, JsonNode before, JsonNode after) {
		if (before == null) {
			return "Yeni planın hazır: \"" + after.path("name").asString() + "\". Planlarım'dan bakabilirsin; sorun olursa yaz.";
		}
		List<String> lines = switch (kind) {
			case "TRAINING" -> training(before, after);
			case "NUTRITION" -> nutrition(before, after);
			case "CARDIO" -> cardio(before, after);
			default -> List.of();
		};
		if (lines.isEmpty()) {
			return "Planını gözden geçirdim; şimdilik değişiklik yok, aynen devam.";
		}
		StringBuilder text = new StringBuilder("Planını güncelledim:");
		lines.stream().limit(MAX_LINES).forEach(line -> text.append("\n• ").append(line));
		if (lines.size() > MAX_LINES) {
			text.append("\n• ve ").append(lines.size() - MAX_LINES).append(" değişiklik daha");
		}
		return text.append("\nPlanlarım'dan bakabilirsin; sorun olursa yaz.").toString();
	}

	private static List<String> training(JsonNode before, JsonNode after) {
		List<String> lines = new ArrayList<>();
		Map<String, JsonNode> oldDays = byName(before.path("days"), "name");
		Map<String, JsonNode> newDays = byName(after.path("days"), "name");
		for (var day : newDays.entrySet()) {
			JsonNode previous = oldDays.get(day.getKey());
			if (previous == null) {
				lines.add("Yeni gün: " + day.getKey());
				continue;
			}
			Map<String, JsonNode> oldExercises = exercises(previous);
			Map<String, JsonNode> newExercises = exercises(day.getValue());
			for (var exercise : newExercises.entrySet()) {
				JsonNode was = oldExercises.get(exercise.getKey());
				String now = prescription(exercise.getValue());
				if (was == null) {
					lines.add(day.getKey() + ": " + exercise.getKey() + " eklendi (" + now + ")");
				} else if (!prescription(was).equals(now)) {
					lines.add(day.getKey() + ": " + exercise.getKey() + " " + prescription(was) + " → " + now);
				}
			}
			oldExercises.keySet().stream().filter(name -> !newExercises.containsKey(name))
					.forEach(name -> lines.add(day.getKey() + ": " + name + " çıkarıldı"));
		}
		oldDays.keySet().stream().filter(name -> !newDays.containsKey(name)).forEach(name -> lines.add("Kaldırılan gün: " + name));
		return lines;
	}

	private static List<String> nutrition(JsonNode before, JsonNode after) {
		List<String> lines = new ArrayList<>();
		target(lines, "Antrenman günü kalori", before.path("targetCalories"), after.path("targetCalories"), " kcal");
		target(lines, "Antrenman günü protein", before.path("targetProteinG"), after.path("targetProteinG"), " g");
		target(lines, "Dinlenme günü kalori", before.path("restTargetCalories"), after.path("restTargetCalories"), " kcal");
		target(lines, "Su", before.path("waterLiters"), after.path("waterLiters"), " L");
		Map<String, JsonNode> oldMeals = meals(before);
		Map<String, JsonNode> newMeals = meals(after);
		for (var meal : newMeals.entrySet()) {
			JsonNode previous = oldMeals.get(meal.getKey());
			if (previous == null) {
				lines.add("Yeni öğün: " + meal.getKey());
				continue;
			}
			Map<String, JsonNode> oldItems = byName(previous.path("items"), "name");
			Map<String, JsonNode> newItems = byName(meal.getValue().path("items"), "name");
			for (var item : newItems.entrySet()) {
				JsonNode was = oldItems.get(item.getKey());
				String amount = text(item.getValue(), "amount");
				if (was == null) {
					lines.add(meal.getKey() + ": " + item.getKey() + " eklendi" + (amount.isEmpty() ? "" : " (" + amount + ")"));
				} else if (!text(was, "amount").equals(amount)) {
					lines.add(meal.getKey() + ": " + item.getKey() + " " + orDash(text(was, "amount")) + " → " + orDash(amount));
				}
			}
			oldItems.keySet().stream().filter(name -> !newItems.containsKey(name))
					.forEach(name -> lines.add(meal.getKey() + ": " + name + " çıkarıldı"));
		}
		oldMeals.keySet().stream().filter(name -> !newMeals.containsKey(name)).forEach(name -> lines.add("Kaldırılan öğün: " + name));
		return lines;
	}

	private static List<String> cardio(JsonNode before, JsonNode after) {
		List<String> lines = new ArrayList<>();
		Map<String, JsonNode> oldSessions = sessions(before);
		Map<String, JsonNode> newSessions = sessions(after);
		for (var session : newSessions.entrySet()) {
			JsonNode was = oldSessions.get(session.getKey());
			String now = session(session.getValue());
			if (was == null) {
				lines.add("Yeni seans: " + session.getKey() + (now.isEmpty() ? "" : " (" + now + ")"));
			} else if (!session(was).equals(now)) {
				lines.add(session.getKey() + ": " + session(was) + " → " + now);
			}
		}
		oldSessions.keySet().stream().filter(name -> !newSessions.containsKey(name)).forEach(name -> lines.add("Kaldırılan seans: " + name));
		return lines;
	}

	/** "4 × 8 · 80 kg · 90 sn", the way the editor shows a line. */
	static String prescription(JsonNode exercise) {
		List<String> setReps = new ArrayList<>();
		exercise.path("setReps").forEach(rep -> setReps.add(rep.asString()));
		List<String> kinds = new ArrayList<>();
		exercise.path("setTypes").forEach(kind -> kinds.add(kind.asString()));
		boolean allWorking = kinds.stream().allMatch(kind -> kind.isEmpty() || kind.equals("NORMAL"));
		String sets;
		if (!setReps.isEmpty() && !allWorking) {
			// "15 (ısınma) / 8 / 8 / 6 (tükeniş)": a change of kind is a change the member should hear about.
			List<String> parts = new ArrayList<>();
			for (int index = 0; index < setReps.size(); index++) {
				String kind = index < kinds.size() ? SET_KIND_LABELS.getOrDefault(kinds.get(index), "") : "";
				parts.add(setReps.get(index) + (kind.isEmpty() ? "" : " (" + kind + ")"));
			}
			sets = String.join(" / ", parts);
		} else if (!setReps.isEmpty()) {
			sets = setReps.stream().distinct().count() == 1 ? setReps.size() + " × " + setReps.getFirst() : String.join(" / ", setReps);
		} else {
			sets = exercise.path("setCount").asInt() + " × " + text(exercise, "reps");
		}
		StringBuilder line = new StringBuilder(sets);
		if (exercise.path("targetWeightKg").isNumber()) {
			line.append(" · ").append(number(exercise.path("targetWeightKg").decimalValue())).append(" kg");
		}
		if (exercise.path("restSeconds").isNumber()) {
			line.append(" · ").append(exercise.path("restSeconds").asInt()).append(" sn");
		}
		// Weights, drops, clusters and a superset change how the exercise is done: the member hears about them too.
		List<String> weights = new ArrayList<>();
		int position = 0;
		for (JsonNode percent : exercise.path("setWeightPercents")) {
			position++;
			if (percent.isNumber()) weights.add(position + ".set %" + percent.asInt());
		}
		if (!weights.isEmpty()) {
			line.append(" · ağırlık ").append(String.join(", ", weights));
		}
		int set = 0;
		for (JsonNode drop : exercise.path("drops")) {
			set++;
			if (drop.isObject()) {
				line.append(" · ").append(set).append(".set drop ").append(drop.path("count").asInt()).append("×")
						.append(text(drop, "reps")).append(" %").append(drop.path("percent").asInt());
			}
		}
		for (JsonNode cluster : exercise.path("clusters")) {
			line.append(" · küme ").append(cluster.path("fromSet").asInt()).append("-").append(cluster.path("toSet").asInt())
					.append(" (").append(cluster.path("restSeconds").asInt()).append(" sn)");
		}
		if (exercise.path("supersetWithNext").asBoolean(false)) {
			line.append(" · süper set");
		}
		return line.toString();
	}

	private static String session(JsonNode session) {
		List<String> parts = new ArrayList<>();
		if (session.path("durationMinutes").isNumber()) parts.add(session.path("durationMinutes").asInt() + " dk");
		String intensity = text(session, "intensity");
		if (!intensity.isEmpty()) parts.add(switch (intensity) {
			case "HAFIF" -> "hafif";
			case "ORTA" -> "orta";
			case "YUKSEK" -> "yüksek";
			default -> intensity;
		});
		return String.join(" · ", parts);
	}

	private static void target(List<String> lines, String label, JsonNode before, JsonNode after, String unit) {
		BigDecimal was = before.isNumber() ? before.decimalValue() : null;
		BigDecimal now = after.isNumber() ? after.decimalValue() : null;
		if (!Objects.equals(was == null ? null : was.stripTrailingZeros(), now == null ? null : now.stripTrailingZeros())) {
			lines.add(label + ": " + (was == null ? "—" : number(was) + unit) + " → " + (now == null ? "—" : number(now) + unit));
		}
	}

	private static Map<String, JsonNode> exercises(JsonNode day) {
		Map<String, JsonNode> byName = new LinkedHashMap<>();
		day.path("exercises").forEach(exercise -> byName.putIfAbsent(exercise.path("exercise").path("name").asString(), exercise));
		return byName;
	}

	/** Meals keyed by day type and name, since "Sabah" exists on training and rest days alike. */
	private static Map<String, JsonNode> meals(JsonNode plan) {
		Map<String, JsonNode> byName = new LinkedHashMap<>();
		plan.path("meals").forEach(meal -> {
			String day = "REST".equals(text(meal, "dayType")) ? " (dinlenme)" : "";
			byName.putIfAbsent(text(meal, "name") + day, meal);
		});
		return byName;
	}

	private static Map<String, JsonNode> sessions(JsonNode plan) {
		Map<String, JsonNode> byName = new LinkedHashMap<>();
		plan.path("sessions").forEach(session -> {
			String day = text(session, "dayLabel");
			byName.putIfAbsent((day.isEmpty() ? "" : day + " ") + text(session, "activity"), session);
		});
		return byName;
	}

	private static Map<String, JsonNode> byName(JsonNode array, String field) {
		Map<String, JsonNode> byName = new LinkedHashMap<>();
		array.forEach(node -> byName.putIfAbsent(text(node, field), node));
		return byName;
	}

	private static String text(JsonNode node, String field) {
		JsonNode value = node.path(field);
		return value.isMissingNode() || value.isNull() ? "" : value.asString();
	}

	private static String orDash(String value) {
		return value.isEmpty() ? "—" : value;
	}

	private static String number(BigDecimal value) {
		return value.stripTrailingZeros().toPlainString().replace('.', ',');
	}
}
