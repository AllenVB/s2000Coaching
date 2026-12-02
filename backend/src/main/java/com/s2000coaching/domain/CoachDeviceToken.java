package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One of the coach's phones running the app with notifications allowed: the token Apple or Firebase gave it. */
@Entity
@Table(name = "coach_device_token")
public class CoachDeviceToken {

	@Id
	private UUID id;

	@Column(name = "coach_id", nullable = false)
	private UUID coachId;

	@Column(nullable = false, length = 10)
	private String platform;

	@Column(nullable = false, unique = true, length = 512)
	private String token;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected CoachDeviceToken() {
	}

	public CoachDeviceToken(UUID id, UUID coachId, String platform, String token, Instant now) {
		this.id = id;
		this.coachId = coachId;
		this.platform = platform;
		this.token = token;
		this.createdAt = now;
	}

	/** The same phone, now signed in as another coach account (or again): its notifications follow that account. */
	public void rebind(UUID coachId) {
		this.coachId = coachId;
	}

	public UUID getId() {
		return id;
	}

	public UUID getCoachId() {
		return coachId;
	}

	public String getPlatform() {
		return platform;
	}

	public String getToken() {
		return token;
	}
}
