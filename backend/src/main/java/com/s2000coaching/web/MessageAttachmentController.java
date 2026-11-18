package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MessageAttachmentService;
import com.s2000coaching.web.dto.MessageResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Photos and voice messages in a thread: the student sends and reads in their own thread, the coach in any. The file is
 * a form upload ({@code file}, {@code kind} IMAGE or AUDIO, optional {@code durationSeconds} and {@code caption}).
 */
@RestController
public class MessageAttachmentController {

	private final MessageAttachmentService attachments;
	private final MemberAuthService memberAuthService;

	public MessageAttachmentController(MessageAttachmentService attachments, MemberAuthService memberAuthService) {
		this.attachments = attachments;
		this.memberAuthService = memberAuthService;
	}

	@PostMapping("/api/member/messages/attachments")
	public MessageResponse sendAsMember(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestParam("file") MultipartFile file, @RequestParam("kind") String kind,
			@RequestParam(value = "durationSeconds", required = false) Integer durationSeconds,
			@RequestParam(value = "caption", required = false) String caption) throws IOException {
		Member member = memberAuthService.requireMember(authorization);
		return attachments.sendAsMember(member, kind, file.getContentType(), file.getBytes(), durationSeconds, caption);
	}

	@GetMapping("/api/member/messages/{messageId}/attachment")
	public ResponseEntity<InputStreamResource> readAsMember(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@PathVariable UUID messageId) {
		return stream(attachments.readAsMember(memberAuthService.requireMember(authorization), messageId));
	}

	@PostMapping("/api/admin/members/{memberId}/messages/attachments")
	public MessageResponse sendAsCoach(@PathVariable UUID memberId, @RequestParam("file") MultipartFile file,
			@RequestParam("kind") String kind,
			@RequestParam(value = "durationSeconds", required = false) Integer durationSeconds,
			@RequestParam(value = "caption", required = false) String caption) throws IOException {
		return attachments.sendAsCoach(memberId, kind, file.getContentType(), file.getBytes(), durationSeconds, caption);
	}

	@GetMapping("/api/admin/messages/{messageId}/attachment")
	public ResponseEntity<InputStreamResource> readAsCoach(@PathVariable UUID messageId) {
		return stream(attachments.readAsCoach(messageId));
	}

	private static ResponseEntity<InputStreamResource> stream(MessageAttachmentService.StoredFile file) {
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(file.contentType()))
				.contentLength(file.sizeBytes())
				.cacheControl(CacheControl.noStore().cachePrivate())
				.body(new InputStreamResource(file.content()));
	}
}
