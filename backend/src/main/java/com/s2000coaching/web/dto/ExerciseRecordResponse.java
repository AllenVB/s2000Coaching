package com.s2000coaching.web.dto;

import com.s2000coaching.domain.ExerciseRecord;
import java.math.BigDecimal;
import java.time.LocalDate;

/** One workout's strongest set of one exercise, as the member's data export lists it. */
public record ExerciseRecordResponse(String exerciseName, String dayName, LocalDate performedOn, BigDecimal weightKg,
		int reps, BigDecimal estimatedOneRepMaxKg) {

	public static ExerciseRecordResponse from(ExerciseRecord record) {
		return new ExerciseRecordResponse(record.getExercise().getName(), record.getDayName(), record.getPerformedOn(),
				record.getWeightKg(), record.getReps(), record.getOneRepMaxKg());
	}
}
