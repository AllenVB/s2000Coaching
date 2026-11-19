package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A browser the coach turned notifications on in. */
@Entity
@Table(name = "coach_push_subscription")
public class CoachPushSubscription {

	@Id
	private UUID id;

	@Column(name = "coach_id", nullable = false)
	private UUID coachId;

	@Column(nullable = false, unique = true, length = 1000)
	private String endpoint;

	@Column(nullable = false, length = 200)
	private String p256dh;

	@Column(nullable = false, length = 100)
	private String auth;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected CoachPushSubscription() {
	}

	public CoachPushSubscription(UUID id, UUID coachId, String endpoint, String p256dh, String auth, Instant now) {
		this.id = id;
		this.coachId = coachId;
		this.endpoint = endpoint;
		this.p256dh = p256dh;
		this.auth = auth;
		this.createdAt = now;
	}

	/** The same browser subscribed again (new keys, or another coach signed in on it). */
	public void rebind(UUID coachId, String p256dh, String auth) {
		this.coachId = coachId;
		this.p256dh = p256dh;
		this.auth = auth;
	}

	public UUID getId() {
		return id;
	}

	public UUID getCoachId() {
		return coachId;
	}

	public String getEndpoint() {
		return endpoint;
	}

	public String getP256dh() {
		return p256dh;
	}

	public String getAuth() {
		return auth;
	}
}
