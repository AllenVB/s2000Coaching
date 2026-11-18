package com.s2000coaching.web.dto;

import com.s2000coaching.domain.Message;
import com.s2000coaching.domain.MessageSender;
import java.time.Instant;
import java.util.UUID;

public record MessageResponse(UUID id, MessageSender sender, String body, Instant createdAt, Instant readAt,
		/** A photo or voice message sent with it; null for a text message. */
		Attachment attachment) {

	public record Attachment(String kind, String contentType, long sizeBytes, Integer durationSeconds) {
	}

	public MessageResponse(UUID id, MessageSender sender, String body, Instant createdAt, Instant readAt) {
		this(id, sender, body, createdAt, readAt, null);
	}

	public MessageResponse withAttachment(Attachment attachment) {
		return new MessageResponse(id, sender, body, createdAt, readAt, attachment);
	}


	public static MessageResponse from(Message message) {
		return new MessageResponse(message.getId(), message.getSender(), message.getBody(),
				message.getCreatedAt(), message.getReadAt());
	}
}
