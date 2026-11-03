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
 * One entry in the member's notification channel: that the coach did something, and where to read
 * it. Deliberately holds no coaching content — a notification is not a copy of the answer, it is a
 * pointer to it, so nothing health-related lives outside the member's own area.
 */
@Entity
@Table(name = "member_notification")
public class MemberNotification {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Column(nullable = false)
	private String title;

	/** Where the member reads it, e.g. {@code /uye/mesajlar}. */
	@Column(name = "link_path", nullable = false)
	private String linkPath;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "read_at")
	private Instant readAt;

	protected MemberNotification() {
	}

	public MemberNotification(UUID id, Member member, String title, String linkPath, Instant createdAt) {
		this.id = id;
		this.member = member;
		this.title = title;
		this.linkPath = linkPath;
		this.createdAt = createdAt;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public String getTitle() {
		return title;
	}

	public String getLinkPath() {
		return linkPath;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getReadAt() {
		return readAt;
	}

	public boolean isUnread() {
		return readAt == null;
	}

	/** Opening the panel marks what was in it; a row already read keeps its first time. */
	public void markRead(Instant now) {
		if (readAt == null) {
			readAt = now;
		}
	}
}
