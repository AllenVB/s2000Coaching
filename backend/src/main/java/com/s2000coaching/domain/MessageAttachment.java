package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A photo or voice message belonging to one message of a thread (see MessageAttachmentService). */
@Entity
@Table(name = "message_attachment")
public class MessageAttachment {

	public static final String IMAGE = "IMAGE";
	public static final String AUDIO = "AUDIO";

	@Id
	private UUID id;

	@Column(name = "message_id", nullable = false, unique = true)
	private UUID messageId;

	@Column(name = "member_id", nullable = false)
	private UUID memberId;

	@Column(nullable = false, length = 10)
	private String kind;

	@Column(name = "storage_key", nullable = false, length = 200)
	private String storageKey;

	@Column(name = "content_type", nullable = false, length = 60)
	private String contentType;

	@Column(name = "size_bytes", nullable = false)
	private long sizeBytes;

	@Column(name = "duration_seconds")
	private Integer durationSeconds;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected MessageAttachment() {
	}

	public MessageAttachment(UUID id, UUID messageId, UUID memberId, String kind, String storageKey, String contentType,
			long sizeBytes, Integer durationSeconds, Instant createdAt) {
		this.id = id;
		this.messageId = messageId;
		this.memberId = memberId;
		this.kind = kind;
		this.storageKey = storageKey;
		this.contentType = contentType;
		this.sizeBytes = sizeBytes;
		this.durationSeconds = durationSeconds;
		this.createdAt = createdAt;
	}

	public UUID getMessageId() {
		return messageId;
	}

	public UUID getMemberId() {
		return memberId;
	}

	public String getKind() {
		return kind;
	}

	public String getStorageKey() {
		return storageKey;
	}

	public String getContentType() {
		return contentType;
	}

	public long getSizeBytes() {
		return sizeBytes;
	}

	public Integer getDurationSeconds() {
		return durationSeconds;
	}
}
