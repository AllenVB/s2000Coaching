package com.s2000coaching.web.dto;

import com.s2000coaching.domain.MuscleShares;
import com.s2000coaching.domain.MuscleSource;
import java.util.List;

/** The split the name (failing that, the group) suggests, for the catalogue's "Ada göre öner". */
public record MuscleSuggestionResponse(List<MuscleShareEntry> muscleShares, MuscleSource source) {

	public static MuscleSuggestionResponse from(MuscleShares.Suggestion suggestion) {
		return new MuscleSuggestionResponse(MuscleShareEntry.listOf(suggestion.shares()), suggestion.source());
	}
}
