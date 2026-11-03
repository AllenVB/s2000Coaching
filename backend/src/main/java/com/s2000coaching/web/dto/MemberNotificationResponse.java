package com.s2000coaching.web.dto;

import com.s2000coaching.domain.MemberNotification;
import java.time.Instant;
import java.util.UUID;

/** One entry in the member's notification channel: what happened, where to read it, and whether they have. */
public record MemberNotificationResponse(
		UUID id,
		String title,
		String linkPath,
		Instant createdAt,
		boolean unread) {

	public static MemberNotificationResponse from(MemberNotification notification) {
		return new MemberNotificationResponse(
				notification.getId(),
				notification.getTitle(),
				notification.getLinkPath(),
				notification.getCreatedAt(),
				notification.isUnread());
	}
}
