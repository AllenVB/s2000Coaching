package com.s2000coaching.web.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * One thing waiting for the coach's answer. {@code id} is what the answer is about: the check-in, the form video, or for
 * messages the member, whose unopened messages are together one item. Only the field of its kind is filled.
 */
public record ReplyQueueItem(Kind kind, UUID id, UUID memberId, String fullName, Instant waitingSince,
		List<MessageResponse> messages, CheckInResponse checkIn, FormCheckResponse formCheck) {

	public enum Kind {
		MESSAGE, CHECK_IN, FORM_CHECK
	}
}
