package com.s2000coaching.analytics;

import java.time.Instant;
import java.util.UUID;

/** One person who handed over their details and where they came from. {@code kind} is LEAD or MEMBER. */
public record AcquisitionRow(UUID id, String kind, UUID subjectId, String name, String email, String phone,
		String status, boolean paid, String source, String landingPath, String country, String region, String city,
		Instant createdAt) {
}
