package com.s2000coaching.web;

import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.CoachPushService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** The coach's own notifications, in browsers and on phones running the app: on, off, and a test. */
@RestController
public class AdminPushController {

	private final CoachPushService pushService;
	private final CoachAuthService coachAuthService;

	public AdminPushController(CoachPushService pushService, CoachAuthService coachAuthService) {
		this.pushService = pushService;
		this.coachAuthService = coachAuthService;
	}

	/**
	 * {@code publicKey} is empty when the server has no browser notification keys; {@code nativeEnabled} and
	 * {@code androidEnabled} say whether the iPhone and the Android app can be reached. The pages hide what is off.
	 */
	@GetMapping("/api/admin/push/config")
	public Map<String, Object> config() {
		return Map.of("publicKey", pushService.publicKey(), "nativeEnabled", pushService.nativeEnabled(), "androidEnabled",
				pushService.androidEnabled());
	}

	/** The app on one of the coach's phones turned notifications on: its APNs or Firebase token. */
	@PostMapping("/api/admin/push/devices")
	public ResponseEntity<Void> registerDevice(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody DeviceRequest request) {
		pushService.registerDevice(coachAuthService.requireCoach(authorization).getId(), request.token(), request.platform());
		return ResponseEntity.noContent().build();
	}

	/** Off on that phone, also sent when the coach signs out there. */
	@DeleteMapping("/api/admin/push/devices")
	public ResponseEntity<Void> unregisterDevice(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody DeviceRequest request) {
		pushService.unregisterDevice(coachAuthService.requireCoach(authorization).getId(), request.token());
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/api/admin/push/subscription")
	public ResponseEntity<Void> subscribe(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody SubscriptionRequest request) {
		pushService.subscribe(coachAuthService.requireCoach(authorization).getId(), request.endpoint(), request.p256dh(),
				request.auth());
		return ResponseEntity.noContent().build();
	}

	@DeleteMapping("/api/admin/push/subscription")
	public ResponseEntity<Void> unsubscribe(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody UnsubscribeRequest request) {
		pushService.unsubscribe(coachAuthService.requireCoach(authorization).getId(), request.endpoint());
		return ResponseEntity.noContent().build();
	}

	/** "Deneme bildirimi gönder": answers how many browsers accepted it. */
	@PostMapping("/api/admin/push/test")
	public Map<String, Integer> test() {
		return Map.of("sent", pushService.sendToAll("Bildirimler açık", "Öğrenciler yazınca burada göreceksin.", "/yonetim"));
	}

	public record SubscriptionRequest(@NotBlank @Size(max = 1000) String endpoint, @NotBlank @Size(max = 200) String p256dh,
			@NotBlank @Size(max = 100) String auth) {
	}

	public record UnsubscribeRequest(@NotBlank @Size(max = 1000) String endpoint) {
	}

	public record DeviceRequest(@NotBlank @Size(max = 512) String token, @Size(max = 10) String platform) {
	}
}
