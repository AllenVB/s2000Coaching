package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Muscle;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * A member's muscle map over the last {@code days} days, {@code from} through {@code to}: every muscle with its
 * effective sets (a set counts fully for the exercise's focus muscle and for the others by their share of it), most
 * worked first, with the day it was last worked and the exercises that worked it.
 */
public record MuscleLoadResponse(int days, LocalDate from, LocalDate to, long workouts, List<MuscleSets> muscles) {

	/** {@code lastTrained} is null for a muscle not worked in the window; {@code exercises} most effective first. */
	public record MuscleSets(Muscle muscle, double sets, LocalDate lastTrained, List<ExerciseContribution> exercises) {
	}

	/** One exercise's part in a muscle's load: its sets, the muscle's share of it, and what that came to. */
	public record ExerciseContribution(UUID exerciseId, String name, long sets, int share, double effectiveSets) {
	}
}
