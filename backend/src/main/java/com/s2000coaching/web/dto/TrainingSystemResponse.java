package com.s2000coaching.web.dto;

import com.s2000coaching.domain.TrainingSystem;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/** A training system: its name, the principle and the steps in order. Also what a plan exercise carries. */
public record TrainingSystemResponse(UUID id, String name, String principle, List<String> steps) {

	public static TrainingSystemResponse from(TrainingSystem system) {
		return new TrainingSystemResponse(system.getId(), system.getName(), system.getPrinciple(),
				Arrays.stream(system.getSteps().split("\n")).map(String::trim).filter(step -> !step.isEmpty()).toList());
	}
}
