package com.s2000coaching.service;

import com.s2000coaching.domain.DeviceToken;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.PushSubscription;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.NativePushGateway;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.DeviceTokenRepository;
import com.s2000coaching.repository.PushSubscriptionRepository;
import java.time.Instant;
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
	private final NativePushGateway nativeGateway;

	public PushService(PushSubscriptionRepository subscriptionRepository, PushGateway gateway,
			DeviceTokenRepository deviceTokenRepository, NativePushGateway nativeGateway) {
		this.subscriptionRepository = subscriptionRepository;
		this.gateway = gateway;
		this.deviceTokenRepository = deviceTokenRepository;
		this.nativeGateway = nativeGateway;
	}

	/** Whether any kind of notification can be sent at all. */
	public boolean enabled() {
		return gateway.enabled() || nativeGateway.enabled();
	}

	/** Whether the app can be sent notifications (APNs is configured). */
	public boolean nativeEnabled() {
		return nativeGateway.enabled();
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

	/** Registers the phone the app runs on; the same phone signed in as someone else now notifies them instead. */
	@Transactional
	public void registerDevice(Member member, String token) {
		if (!nativeGateway.enabled()) {
			throw new BadRequestException("Bildirimler şu an kapalı.");
		}
		if (!token.matches("[0-9a-fA-F]{32,200}")) {
			throw new BadRequestException("Geçersiz cihaz anahtarı.");
		}
		deviceTokenRepository.findByToken(token).ifPresentOrElse(
				existing -> existing.rebind(member),
				() -> deviceTokenRepository.save(
						new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, token, Instant.now())));
	}

	@Transactional
	public void unregisterDevice(Member member, String token) {
		deviceTokenRepository.deleteByTokenAndMemberId(token, member.getId());
	}

	@Transactional(readOnly = true)
	public boolean hasDevice(UUID memberId) {
		return (gateway.enabled() && !subscriptionRepository.findAllByMemberId(memberId).isEmpty())
				|| (nativeGateway.enabled() && !deviceTokenRepository.findAllByMemberId(memberId).isEmpty());
	}

	/** @return true when at least one of the member's devices accepted the message */
	@Transactional
	public boolean notify(Member member, String title, String body, String url) {
		boolean delivered = false;
		if (nativeGateway.enabled()) {
			for (DeviceToken device : deviceTokenRepository.findAllByMemberId(member.getId())) {
				var result = nativeGateway.send(device.getToken(), title, body, url);
				if (result == PushGateway.Result.SENT) {
					delivered = true;
				} else if (result == PushGateway.Result.GONE) {
					deviceTokenRepository.delete(device);
				}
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
