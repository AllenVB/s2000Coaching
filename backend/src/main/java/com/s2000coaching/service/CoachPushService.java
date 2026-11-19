package com.s2000coaching.service;

import com.s2000coaching.domain.CoachPushSubscription;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.CoachPushSubscriptionRepository;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The coach's browser notifications: turning them on or off in a browser, and sending to every one of them. */
@Service
public class CoachPushService {

	private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CoachPushService.class);

	private final CoachPushSubscriptionRepository repository;
	private final PushGateway gateway;

	public CoachPushService(CoachPushSubscriptionRepository repository, PushGateway gateway) {
		this.repository = repository;
		this.gateway = gateway;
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
	 * To every browser of every coach; a browser that is gone is forgotten.
	 *
	 * @return how many accepted it
	 */
	public int sendToAll(String title, String body, String url) {
		if (!gateway.enabled()) {
			return 0;
		}
		int sent = 0;
		var subscriptions = repository.findAll();
		for (CoachPushSubscription subscription : subscriptions) {
			var result = gateway.send(subscription.getEndpoint(), subscription.getP256dh(), subscription.getAuth(), title, body, url);
			if (result == PushGateway.Result.SENT) {
				sent++;
			} else if (result == PushGateway.Result.GONE) {
				repository.delete(subscription);
			}
		}
		// Counts only: the title names a student, and logs are not the place for that.
		log.info("Koç bildirimi: {}/{} cihaz kabul etti.", sent, subscriptions.size());
		return sent;
	}
}
