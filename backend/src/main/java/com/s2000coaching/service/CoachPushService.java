package com.s2000coaching.service;

import com.s2000coaching.domain.CoachDeviceToken;
import com.s2000coaching.domain.CoachPushSubscription;
import com.s2000coaching.domain.DeviceToken;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.NativePushGateway;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.CoachDeviceTokenRepository;
import com.s2000coaching.repository.CoachPushSubscriptionRepository;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The coach's notifications: in browsers (Web Push) and on phones running the app (APNs for iOS, Firebase for Android);
 * turning them on or off, and sending to every one of them.
 */
@Service
public class CoachPushService {

	private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CoachPushService.class);

	private final CoachPushSubscriptionRepository repository;
	private final PushGateway gateway;
	private final CoachDeviceTokenRepository deviceRepository;
	/** One per app platform, by {@code DeviceToken} platform. */
	private final Map<String, NativePushGateway> nativeGateways;

	public CoachPushService(CoachPushSubscriptionRepository repository, PushGateway gateway,
			CoachDeviceTokenRepository deviceRepository, List<NativePushGateway> nativeGateways) {
		this.repository = repository;
		this.gateway = gateway;
		this.deviceRepository = deviceRepository;
		this.nativeGateways = nativeGateways.stream().collect(Collectors.toMap(NativePushGateway::platform, Function.identity()));
	}

	/** Whether the iOS app can be sent notifications (APNs is configured). */
	public boolean nativeEnabled() {
		return platformEnabled(DeviceToken.IOS);
	}

	/** Whether the Android app can be sent notifications (Firebase is configured). */
	public boolean androidEnabled() {
		return platformEnabled(DeviceToken.ANDROID);
	}

	private boolean platformEnabled(String platform) {
		NativePushGateway native_ = nativeGateways.get(platform);
		return native_ != null && native_.enabled();
	}

	/** A phone of the coach's turned notifications on; the same token signed in again just follows the account. */
	@Transactional
	public void registerDevice(UUID coachId, String token, String platform) {
		String which = platform == null || platform.isBlank() ? DeviceToken.IOS : platform.trim().toUpperCase(Locale.ROOT);
		if (!which.equals(DeviceToken.IOS) && !which.equals(DeviceToken.ANDROID)) {
			throw new BadRequestException("Bilinmeyen cihaz türü.");
		}
		if (!platformEnabled(which)) {
			throw new BadRequestException("Bildirimler şu an kapalı.");
		}
		// The same shapes the members' phones are checked against (PushService).
		String shape = which.equals(DeviceToken.IOS) ? "[0-9a-fA-F]{32,200}" : "[A-Za-z0-9:_\\-]{20,512}";
		if (!token.matches(shape)) {
			throw new BadRequestException("Geçersiz cihaz anahtarı.");
		}
		deviceRepository.findByToken(token).ifPresentOrElse(
				existing -> existing.rebind(coachId),
				() -> deviceRepository.save(new CoachDeviceToken(UUID.randomUUID(), coachId, which, token, Instant.now())));
	}

	@Transactional
	public void unregisterDevice(UUID coachId, String token) {
		deviceRepository.deleteByTokenAndCoachId(token, coachId);
	}

	/** Empty when browser notifications are not set up on the server (no VAPID keys). */
	public String publicKey() {
		return gateway.enabled() ? gateway.publicKey() : "";
	}

	@Transactional
	public void subscribe(UUID coachId, String endpoint, String p256dh, String auth) {
		if (!gateway.enabled()) {
			throw new BadRequestException("Bildirimler şu an kapalı.");
		}
		if (!endpoint.startsWith("https://")) {
			throw new BadRequestException("Geçersiz bildirim adresi.");
		}
		repository.findByEndpoint(endpoint).ifPresentOrElse(
				existing -> existing.rebind(coachId, p256dh, auth),
				() -> repository.save(new CoachPushSubscription(UUID.randomUUID(), coachId, endpoint, p256dh, auth, Instant.now())));
	}

	@Transactional
	public void unsubscribe(UUID coachId, String endpoint) {
		repository.deleteByEndpointAndCoachId(endpoint, coachId);
	}

	/**
	 * To every browser and every phone of every coach; one that is gone is forgotten.
	 *
	 * @return how many accepted it
	 */
	public int sendToAll(String title, String body, String url) {
		int sent = 0;
		int tried = 0;
		for (CoachDeviceToken device : deviceRepository.findAll()) {
			// Each phone through its own platform's service; one whose service is not set up is skipped, not dropped.
			NativePushGateway native_ = nativeGateways.get(device.getPlatform());
			if (native_ == null || !native_.enabled()) {
				continue;
			}
			tried++;
			var result = native_.send(device.getToken(), title, body, url);
			if (result == PushGateway.Result.SENT) {
				sent++;
			} else if (result == PushGateway.Result.GONE) {
				deviceRepository.delete(device);
			}
		}
		if (gateway.enabled()) {
			var subscriptions = repository.findAll();
			for (CoachPushSubscription subscription : subscriptions) {
				tried++;
				var result = gateway.send(subscription.getEndpoint(), subscription.getP256dh(), subscription.getAuth(), title, body, url);
				if (result == PushGateway.Result.SENT) {
					sent++;
				} else if (result == PushGateway.Result.GONE) {
					repository.delete(subscription);
				}
			}
		}
		// Counts only: the title names a student, and logs are not the place for that.
		log.info("Koç bildirimi: {}/{} cihaz kabul etti.", sent, tried);
		return sent;
	}
}
