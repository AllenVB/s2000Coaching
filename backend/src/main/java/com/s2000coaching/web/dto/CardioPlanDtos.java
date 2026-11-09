package com.s2000coaching.web.dto;

import com.s2000coaching.domain.CardioPlan;
import com.s2000coaching.domain.CardioSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Request and response shapes of cardio plans. */
public final class CardioPlanDtos {

	private CardioPlanDtos() {
	}

	/** One session as the editor sends it; the order of the list is the order of the plan. */
	public record Session(
			UUID id,
			@Size(max = 40) String dayLabel,
			@NotBlank @Size(max = 80) String activity,
			@Min(1) @Max(600) Integer durationMinutes,
			@Pattern(regexp = "HAFIF|ORTA|YUKSEK") String intensity,
			@Size(max = 120) String target,
			@Size(max = 1000) String note) {

		static Session from(CardioSession session) {
			return new Session(session.getId(), session.getDayLabel(), session.getActivity(),
					session.getDurationMinutes(), session.getIntensity(), session.getTarget(), session.getNote());
		}
	}

	/** The whole plan: saving it replaces the sessions with the list given, in that order. */
	public record UpsertPlan(
			@NotBlank @Size(max = 120) String name,
			@Size(max = 2000) String note,
			@NotNull @Size(max = 21) List<@Valid @NotNull Session> sessions) {
	}

	public record CreatePlan(@NotBlank @Size(max = 120) String name) {
	}

	public record Plan(UUID id, UUID memberId, String name, String note, boolean active, boolean template,
			List<Session> sessions, Instant createdAt, Instant updatedAt) {

		public static Plan from(CardioPlan plan) {
			return new Plan(plan.getId(), plan.getMember() == null ? null : plan.getMember().getId(), plan.getName(),
					plan.getNote(), plan.isActive(), plan.isTemplate(),
					plan.getSessions().stream().map(Session::from).toList(), plan.getCreatedAt(), plan.getUpdatedAt());
		}
	}
}
