package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Muscle;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** One muscle's share of an exercise's work, in percent. */
public record MuscleShareEntry(@NotNull Muscle muscle, @Min(5) @Max(100) int share) {

	/** Largest share first, then in the muscles' own order. */
	public static List<MuscleShareEntry> listOf(Map<Muscle, Integer> shares) {
		return shares.entrySet().stream()
				.map(entry -> new MuscleShareEntry(entry.getKey(), entry.getValue()))
				.sorted(Comparator.comparingInt(MuscleShareEntry::share).reversed()
						.thenComparing(entry -> entry.muscle().ordinal()))
				.toList();
	}
}
