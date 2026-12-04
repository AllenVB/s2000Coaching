package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Muscle;
import java.time.LocalDate;
import java.util.List;

/**
 * A member's muscle map over the last {@code days} days, {@code from} through {@code to}: every muscle with its
 * effective sets (a set counts 1 for the exercise's main muscles and 0.5 for its helpers), most worked first.
 */
public record MuscleLoadResponse(int days, LocalDate from, LocalDate to, long workouts, List<MuscleSets> muscles) {

	public record MuscleSets(Muscle muscle, double sets) {
	}
}
