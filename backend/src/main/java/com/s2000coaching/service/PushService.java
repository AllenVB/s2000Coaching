package com.s2000coaching.service;

import com.s2000coaching.domain.DeviceToken;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.PushSubscription;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.NativePushGateway;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.DeviceTokenRepository;
import com.s2000coaching.repository.MemberNotificationRepository;
import com.s2000coaching.repository.PushSubscriptionRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phone notifications: which devices a member allowed, and sending to them — browsers through Web Push, the iOS app
 * through APNs. A device whose push service says it is gone is forgotten on the spot, so a reinstalled app does not
 * leave dead addresses behind.
 */
@Service
public class PushService implements MemberDataEraser {

	private final PushSubscriptionRepository subscriptionRepository;
	private final PushGateway gateway;
	private final DeviceTokenRepository deviceTokenRepository;
	/** One per app platform (APNs for iOS, Firebase for Android), by {@code DeviceToken} platform. */
	private final java.util.Map<String, NativePushGateway> nativeGateways;
	private final MemberNotificationRepository notificationRepository;

	public PushService(PushSubscriptionRepository subscriptionRepository, PushGateway gateway,
			DeviceTokenRepository deviceTokenRepository, java.util.List<NativePushGateway> nativeGateways,
			MemberNotificationRepository notificationRepository) {
		this.notificationRepository = notificationRepository;
		this.subscriptionRepository = subscriptionRepository;
		this.gateway = gateway;
		this.deviceTokenRepository = deviceTokenRepository;
		this.nativeGateways = nativeGateways.stream()
				.collect(java.util.stream.Collectors.toMap(NativePushGateway::platform, g -> g));
	}

	/** Whether any kind of notification can be sent at all. */
	public boolean enabled() {
		return gateway.enabled() || nativeGateways.values().stream().anyMatch(NativePushGateway::enabled);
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

	public String publicKey() {
		return gateway.publicKey();
	}

	@Transactional
	public void subscribe(Member member, String endpoint, String p256dh, String auth) {
		if (!gateway.enabled()) {
			throw new BadRequestException("Bildirimler şu an kapalı.");
		}
		if (!endpoint.startsWith("https://")) {
			throw new BadRequestException("Geçersiz bildirim adresi.");
		}
		subscriptionRepository.findByEndpoint(endpoint).ifPresentOrElse(
				existing -> existing.rebind(member, p256dh, auth),
				() -> subscriptionRepository.save(
						new PushSubscription(UUID.randomUUID(), member, endpoint, p256dh, auth, Instant.now())));
	}

	@Transactional
	public void unsubscribe(Member member, String endpoint) {
		subscriptionRepository.deleteByEndpointAndMemberId(endpoint, member.getId());
	}

	/** An iOS build sends only the token, so that is the default platform. */
	@Transactional
	public void registerDevice(Member member, String token) {
		registerDevice(member, token, DeviceToken.IOS);
	}

	/**
	 * Registers the phone the app runs on; the same phone signed in as someone else now notifies them instead. Apple's
	 * tokens are hex; Firebase's are longer, of letters, digits, ':', '-' and '_'.
	 */
	@Transactional
	public void registerDevice(Member member, String token, String platform) {
		registerDevice(member, token, platform, null);
	}

	/** @param badge whether the app icon shows the unread count on this phone; null keeps what it was (on: new phone) */
	@Transactional
	public void registerDevice(Member member, String token, String platform, Boolean badge) {
		String which = platform == null || platform.isBlank() ? DeviceToken.IOS : platform.trim().toUpperCase(java.util.Locale.ROOT);
		if (!which.equals(DeviceToken.IOS) && !which.equals(DeviceToken.ANDROID)) {
			throw new BadRequestException("Bilinmeyen cihaz türü.");
		}
		if (!platformEnabled(which)) {
			throw new BadRequestException("Bildirimler şu an kapalı.");
		}
		String shape = which.equals(DeviceToken.IOS) ? "[0-9a-fA-F]{32,200}" : "[A-Za-z0-9:_\\-]{20,512}";
		if (!token.matches(shape)) {
			throw new BadRequestException("Geçersiz cihaz anahtarı.");
		}
		DeviceToken existing = deviceTokenRepository.findByToken(token).orElse(null);
		DeviceToken device = existing != null ? existing : new DeviceToken(UUID.randomUUID(), member, which, token, Instant.now());
		device.rebind(member);
		if (badge != null) {
			device.setBadge(badge);
		}
		if (existing == null) {
			deviceTokenRepository.save(device);
		}
	}

	@Transactional
	public void unregisterDevice(Member member, String token) {
		deviceTokenRepository.deleteByTokenAndMemberId(token, member.getId());
	}

	@Transactional(readOnly = true)
	public boolean hasDevice(UUID memberId) {
		return (gateway.enabled() && !subscriptionRepository.findAllByMemberId(memberId).isEmpty())
				|| deviceTokenRepository.findAllByMemberId(memberId).stream().anyMatch(d -> platformEnabled(d.getPlatform()));
	}

	/** @return true when at least one of the member's devices accepted the message */
	@Transactional
	public boolean notify(Member member, String title, String body, String url) {
		boolean delivered = false;
		List<DeviceToken> devices = deviceTokenRepository.findAllByMemberId(member.getId());
		// The number on the app icon: the bell's unread entries, this one included (it is written before the push).
		Integer unread = devices.stream().anyMatch(DeviceToken::isBadge)
				? (int) Math.min(999, notificationRepository.countByMemberIdAndReadAtIsNull(member.getId()))
				: null;
		for (DeviceToken device : devices) {
			// Each phone through its own platform's service; one whose service is not set up is skipped, not dropped.
			NativePushGateway native_ = nativeGateways.get(device.getPlatform());
			if (native_ == null || !native_.enabled()) {
				continue;
			}
			var result = native_.send(device.getToken(), title, body, url, device.isBadge() ? unread : null);
			if (result == PushGateway.Result.SENT) {
				delivered = true;
			} else if (result == PushGateway.Result.GONE) {
				deviceTokenRepository.delete(device);
			}
		}
		if (!gateway.enabled()) {
			return delivered;
		}
		for (PushSubscription subscription : subscriptionRepository.findAllByMemberId(member.getId())) {
			var result = gateway.send(subscription.getEndpoint(), subscription.getP256dh(), subscription.getAuth(),
					title, body, url);
			if (result == PushGateway.Result.SENT) {
				delivered = true;
			} else if (result == PushGateway.Result.GONE) {
				subscriptionRepository.delete(subscription);
			}
		}
		return delivered;
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		subscriptionRepository.deleteAllByMemberId(memberId);
		deviceTokenRepository.deleteAllByMemberId(memberId);
	}
}
