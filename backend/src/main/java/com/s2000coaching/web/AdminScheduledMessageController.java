package com.s2000coaching.web;

import com.s2000coaching.service.ScheduledMessageService;
import com.s2000coaching.web.dto.ScheduleMessageRequest;
import com.s2000coaching.web.dto.ScheduledMessageResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The coach's messages waiting to go out at a set time. */
@RestController
public class AdminScheduledMessageController {

	private final ScheduledMessageService scheduledMessageService;

	public AdminScheduledMessageController(ScheduledMessageService scheduledMessageService) {
		this.scheduledMessageService = scheduledMessageService;
	}

	@PostMapping("/api/admin/messages/scheduled")
	public List<ScheduledMessageResponse> schedule(@Valid @RequestBody ScheduleMessageRequest request) {
		return scheduledMessageService.schedule(request.memberIds(), request.body(), request.sendAt());
	}

	@GetMapping("/api/admin/messages/scheduled")
	public List<ScheduledMessageResponse> pending(@RequestParam(required = false) UUID memberId) {
		return scheduledMessageService.pending(memberId);
	}

	@DeleteMapping("/api/admin/messages/scheduled/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void cancel(@PathVariable UUID id) {
		scheduledMessageService.cancel(id);
	}
}
