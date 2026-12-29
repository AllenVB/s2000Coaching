package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * Bearer session for the management area, mirroring {@link MemberSession}: only the token's
 * SHA-256 hash is stored and the raw token is returned once.
 */
@Entity
@Table(name = "coach_session")
public class CoachSession {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "coach_id", nullable = false)
	private CoachAccount coach;

	@Column(name = "token_hash", nullable = false, unique = true, length = 64)
	private String tokenHash;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	/** Opened in the phone app: moves forward while it is used ({@link PhoneSessionPolicy}). */
	@Column(name = "phone", nullable = false)
	private boolean phone;

	protected CoachSession() {
	}

	public CoachSession(UUID id, CoachAccount coach, String tokenHash, Instant createdAt, Instant expiresAt) {
		this.id = id;
		this.coach = coach;
		this.tokenHash = tokenHash;
		this.createdAt = createdAt;
		this.expiresAt = expiresAt;
	}

	public UUID getId() {
		return id;
	}

	public CoachAccount getCoach() {
		return coach;
	}

	public String getTokenHash() {
		return tokenHash;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getExpiresAt() {
		return expiresAt;
	}

	/** Marks this as the phone app's session, with the phone's longer life. */
	public void keepOnPhone(Instant now) {
		this.phone = true;
		this.expiresAt = PhoneSessionPolicy.expiryFor(createdAt, now);
	}

	/** Called on every use; only a phone session moves its end. */
	public void renewOnUse(Instant now) {
		if (phone) {
			this.expiresAt = PhoneSessionPolicy.renewed(createdAt, expiresAt, now);
		}
	}

	public boolean isPhone() {
		return phone;
	}

	public boolean isExpiredAt(Instant now) {
		return expiresAt.isBefore(now);
	}
}
