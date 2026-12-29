package com.s2000coaching.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Which members to tell about their new plans, and in what words. A member is told once the coach has left all of
 * their new plans alone for a while: a plan still being written is not announced half done, and a training and a
 * nutrition plan written one after the other make one notification.
 */
public final class PlanNoticePlanner {

	/** In the order they are named in a sentence. */
	public enum Kind {
		TRAINING("antrenman"), NUTRITION("beslenme"), CARDIO("kardiyo");

		private final String word;

		Kind(String word) {
			this.word = word;
		}
	}

	/** @param hasContent whether there is anything in the plan for the member to read yet */
	public record Pending(Kind kind, UUID planId, UUID memberId, Instant updatedAt, boolean hasContent) {
	}

	public record Notice(UUID memberId, List<Pending> plans) {
	}

	private PlanNoticePlanner() {
	}

	/** @param settledBefore plans changed after this are still being worked on */
	public static List<Notice> due(List<Pending> pending, Instant settledBefore) {
		Map<UUID, List<Pending>> byMember = new LinkedHashMap<>();
		pending.forEach(plan -> byMember.computeIfAbsent(plan.memberId(), id -> new ArrayList<>()).add(plan));
		List<Notice> due = new ArrayList<>();
		byMember.forEach((memberId, plans) -> {
			if (plans.stream().anyMatch(plan -> plan.updatedAt().isAfter(settledBefore))) {
				return;
			}
			List<Pending> written = plans.stream().filter(Pending::hasContent)
					.sorted(Comparator.comparing(Pending::kind)).toList();
			if (!written.isEmpty()) {
				due.add(new Notice(memberId, written));
			}
		});
		return due;
	}

	/** "Koçun yeni antrenman ve beslenme planını hazırladı". */
	public static String title(List<Kind> kinds) {
		List<String> words = kinds.stream().distinct().sorted().map(kind -> kind.word).toList();
		String joined = words.size() == 1 ? words.getFirst()
				: String.join(", ", words.subList(0, words.size() - 1)) + " ve " + words.getLast();
		return "Koçun yeni " + joined + " planını hazırladı";
	}

	/** The plans page, on the tab of the first plan named. */
	public static String path(List<Kind> kinds) {
		return "/uye/planlarim?sekme=" + kinds.stream().sorted().findFirst().orElse(Kind.TRAINING).word;
	}
}
