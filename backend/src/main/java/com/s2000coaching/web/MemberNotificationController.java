package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MemberNotificationService;
import com.s2000coaching.web.dto.MemberNotificationResponse;
import com.s2000coaching.web.dto.UnreadSummaryResponse;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The member's own notification channel; every route reads the member from their session. */
@RestController
public class MemberNotificationController {

	private final MemberNotificationService notifications;
	private final MemberAuthService memberAuthService;

	public MemberNotificationController(MemberNotificationService notifications,
			MemberAuthService memberAuthService) {
		this.notifications = notifications;
		this.memberAuthService = memberAuthService;
	}

	@GetMapping("/api/member/notifications")
	public List<MemberNotificationResponse> list(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		return notifications.list(member.getId());
	}

	/** The badge, polled while a member page is open; reading is a separate, explicit call. */
	@GetMapping("/api/member/notifications/unread")
	public UnreadSummaryResponse unread(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		return notifications.unread(member.getId());
	}

	@PostMapping("/api/member/notifications/read")
	public UnreadSummaryResponse markRead(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		notifications.markAllRead(member.getId());
		return notifications.unread(member.getId());
	}

	/** One entry swiped away. Only the member's own entries can go; anything else is a no-op. */
	@DeleteMapping("/api/member/notifications/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID id,
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		notifications.delete(member.getId(), id);
	}

	/** "Tümünü temizle". */
	@DeleteMapping("/api/member/notifications")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteAll(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		notifications.deleteAll(member.getId());
	}
}
