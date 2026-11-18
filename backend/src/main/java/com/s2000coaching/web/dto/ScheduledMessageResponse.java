package com.s2000coaching.web.dto;

import com.s2000coaching.domain.ScheduledMessage;
import java.time.Instant;
import java.util.UUID;

public record ScheduledMessageResponse(UUID id, UUID memberId, String memberName, String body, Instant sendAt) {

	public static ScheduledMessageResponse from(ScheduledMessage message) {
		return new ScheduledMessageResponse(message.getId(), message.getMember().getId(),
				message.getMember().getFullName(), message.getBody(), message.getSendAt());
	}
}
