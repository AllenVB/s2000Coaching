package com.s2000coaching.web;

import com.s2000coaching.service.WelcomeMessageService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The welcome every new student gets from the coach; empty text turns it off. */
@RestController
public class AdminWelcomeMessageController {

	private final WelcomeMessageService welcomeMessageService;

	public AdminWelcomeMessageController(WelcomeMessageService welcomeMessageService) {
		this.welcomeMessageService = welcomeMessageService;
	}

	@GetMapping("/api/admin/messages/welcome")
	public Map<String, String> get() {
		return Map.of("text", welcomeMessageService.text());
	}

	@PutMapping("/api/admin/messages/welcome")
	public Map<String, String> update(@Valid @RequestBody WelcomeRequest request) {
		return Map.of("text", welcomeMessageService.update(request.text()));
	}

	public record WelcomeRequest(@Size(max = 2000) String text) {
	}
}
