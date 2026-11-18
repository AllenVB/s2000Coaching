package com.s2000coaching.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** One student, or many for a scheduled announcement; each gets the message in their own thread. */
public record ScheduleMessageRequest(
		@NotBlank @Size(max = 4000) String body,
		@NotEmpty @Size(max = 500) List<UUID> memberIds,
		@NotNull Instant sendAt) {
}
