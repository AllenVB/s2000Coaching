package com.s2000coaching.web.dto;

import com.s2000coaching.domain.ClientError;
import java.time.Instant;
import java.util.UUID;

public record ClientErrorResponse(UUID id, String message, String stack, String screen, String platform,
		String appVersion, boolean fatal, int occurrences, Instant firstSeenAt, Instant lastSeenAt) {

	public static ClientErrorResponse from(ClientError error) {
		return new ClientErrorResponse(error.getId(), error.getMessage(), error.getStack(), error.getScreen(),
				error.getPlatform(), error.getAppVersion(), error.isFatal(), error.getOccurrences(),
				error.getFirstSeenAt(), error.getLastSeenAt());
	}
}
