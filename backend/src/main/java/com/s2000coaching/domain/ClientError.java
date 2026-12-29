package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * An error the phone app ran into, one row per distinct error. It deliberately does not say who had it. Written only
 * by {@code ClientErrorRepository.record}, which counts a repeat in one statement.
 */
@Entity
@Table(name = "client_error")
public class ClientError {

	@Id
	private UUID id;

	@Column(nullable = false, length = 64, unique = true)
	private String fingerprint;

	@Column(nullable = false, length = 500)
	private String message;

	@Column(length = 4000)
	private String stack;

	/** The app's route, as its pattern: "ogrenci/[memberId]", never the id itself. */
	@Column(length = 120)
	private String screen;

	@Column(nullable = false, length = 20)
	private String platform;

	@Column(name = "app_version", length = 40)
	private String appVersion;

	/** Whether the app closed or showed its error screen. */
	@Column(nullable = false)
	private boolean fatal;

	@Column(nullable = false)
	private int occurrences;

	@Column(name = "first_seen_at", nullable = false)
	private Instant firstSeenAt;

	@Column(name = "last_seen_at", nullable = false)
	private Instant lastSeenAt;

	protected ClientError() {
	}

	public UUID getId() {
		return id;
	}

	public String getMessage() {
		return message;
	}

	public String getStack() {
		return stack;
	}

	public String getScreen() {
		return screen;
	}

	public String getPlatform() {
		return platform;
	}

	public String getAppVersion() {
		return appVersion;
	}

	public boolean isFatal() {
		return fatal;
	}

	public int getOccurrences() {
		return occurrences;
	}

	public Instant getFirstSeenAt() {
		return firstSeenAt;
	}

	public Instant getLastSeenAt() {
		return lastSeenAt;
	}
}
