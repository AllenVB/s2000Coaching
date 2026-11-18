package com.s2000coaching.web.dto;

import com.s2000coaching.domain.DailyMood;
import java.time.LocalDate;

public record DailyMoodResponse(LocalDate day, int energy, int sleep, int motivation) {

	public static DailyMoodResponse from(DailyMood mood) {
		return new DailyMoodResponse(mood.getDay(), mood.getEnergy(), mood.getSleep(), mood.getMotivation());
	}
}
