package com.s2000coaching.web;

import com.s2000coaching.service.MessageService;
import com.s2000coaching.service.ReplyQueueService;
import com.s2000coaching.web.dto.AnswerMessagesRequest;
import com.s2000coaching.web.dto.ReplyQueueItem;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * The coach's "answer, next" list. Check-ins and form videos are answered at their own addresses; messages here, where
 * only what was on screen becomes read. Behind the coach session gate in {@code WebConfig}.
 */
@RestController
public class AdminReplyQueueController {

	private final ReplyQueueService queueService;
	private final MessageService messageService;

	public AdminReplyQueueController(ReplyQueueService queueService, MessageService messageService) {
		this.queueService = queueService;
		this.messageService = messageService;
	}

	@GetMapping("/api/admin/reply-queue")
	public List<ReplyQueueItem> queue() {
		return queueService.load();
	}

	@PostMapping("/api/admin/reply-queue/messages/{memberId}")
	public ResponseEntity<Void> answerMessages(@PathVariable UUID memberId,
			@Valid @RequestBody AnswerMessagesRequest request) {
		messageService.answer(memberId, request.reply(), request.seenUntil());
		return ResponseEntity.noContent().build();
	}
}
