package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One phone running the app with notifications allowed: the token Apple gave it. */
@Entity
@Table(name = "device_token")
public class DeviceToken {

	public static final String IOS = "IOS";
	public static final String ANDROID = "ANDROID";

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Column(nullable = false, length = 10)
	private String platform;

	@Column(nullable = false, unique = true, length = 512)
	private String token;

	/** Whether this phone shows the unread count on the app icon; the member can turn it off in the app. */
	@Column(nullable = false)
	private boolean badge = true;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected DeviceToken() {
	}

	public DeviceToken(UUID id, Member member, String platform, String token, Instant now) {
		this.id = id;
		this.member = member;
		this.platform = platform;
		this.token = token;
		this.createdAt = now;
	}

	/** The same phone, now signed in as someone else (or again): its notifications follow the new member. */
	public void rebind(Member member) {
		this.member = member;
	}

	public boolean isBadge() {
		return badge;
	}

	public void setBadge(boolean badge) {
		this.badge = badge;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public String getPlatform() {
		return platform;
	}

	public String getToken() {
		return token;
	}
}
