package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A coach message written now, to be sent at {@code sendAt}. {@code sentAt} is set once it went out. */
@Entity
@Table(name = "scheduled_message")
public class ScheduledMessage {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Column(nullable = false, columnDefinition = "text")
	private String body;

	@Column(name = "send_at", nullable = false)
	private Instant sendAt;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "sent_at")
	private Instant sentAt;

	protected ScheduledMessage() {
	}

	public ScheduledMessage(UUID id, Member member, String body, Instant sendAt, Instant createdAt) {
		this.id = id;
		this.member = member;
		this.body = body;
		this.sendAt = sendAt;
		this.createdAt = createdAt;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public String getBody() {
		return body;
	}

	public Instant getSendAt() {
		return sendAt;
	}

	public Instant getSentAt() {
		return sentAt;
	}
}
