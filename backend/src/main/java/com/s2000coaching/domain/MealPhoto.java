package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A photo of one meal a member ate, so the coach sees the plate and not only the numbers. Two files sit behind it:
 * the photo (at most 1600 px) and a small copy for the lists, so a day of meals does not download full images.
 *
 * <p>Health data under KVKK in the same way as the daily intake it illustrates: only the member and their coach see
 * it, and nothing is stored before the member's explicit consent.
 */
@Entity
@Table(name = "meal_photo")
public class MealPhoto {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Column(name = "eaten_on", nullable = false)
	private LocalDate eatenOn;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private MealSlot slot;

	@Column(length = 300)
	private String note;

	@Column(name = "storage_key", nullable = false, length = 300)
	private String storageKey;

	@Column(name = "thumb_key", nullable = false, length = 300)
	private String thumbKey;

	@Column(name = "size_bytes", nullable = false)
	private long sizeBytes;

	@Column(name = "thumb_size_bytes", nullable = false)
	private long thumbSizeBytes;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected MealPhoto() {
	}

	public MealPhoto(UUID id, Member member, LocalDate eatenOn, MealSlot slot, String note, String storageKey,
			long sizeBytes, String thumbKey, long thumbSizeBytes, Instant createdAt) {
		this.id = id;
		this.member = member;
		this.eatenOn = eatenOn;
		this.slot = slot;
		this.note = note;
		this.storageKey = storageKey;
		this.sizeBytes = sizeBytes;
		this.thumbKey = thumbKey;
		this.thumbSizeBytes = thumbSizeBytes;
		this.createdAt = createdAt;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public LocalDate getEatenOn() {
		return eatenOn;
	}

	public MealSlot getSlot() {
		return slot;
	}

	public String getNote() {
		return note;
	}

	public String getStorageKey() {
		return storageKey;
	}

	public String getThumbKey() {
		return thumbKey;
	}

	public long getSizeBytes() {
		return sizeBytes;
	}

	public long getThumbSizeBytes() {
		return thumbSizeBytes;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
