package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** A plan as it stood at the end of one day it was changed (see PlanHistoryService). */
@Entity
@Table(name = "plan_snapshot")
public class PlanSnapshot {

	@Id
	private UUID id;

	/** TRAINING, NUTRITION or CARDIO. */
	@Column(nullable = false, length = 12)
	private String kind;

	@Column(name = "plan_id", nullable = false)
	private UUID planId;

	@Column(name = "member_id")
	private UUID memberId;

	@Column(name = "plan_name", nullable = false, length = 160)
	private String planName;

	@Column(name = "taken_on", nullable = false)
	private LocalDate takenOn;

	@Column(nullable = false, columnDefinition = "text")
	private String content;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected PlanSnapshot() {
	}

	public PlanSnapshot(UUID id, String kind, UUID planId, UUID memberId, LocalDate takenOn) {
		this.id = id;
		this.kind = kind;
		this.planId = planId;
		this.memberId = memberId;
		this.takenOn = takenOn;
	}

	public void capture(String planName, String content, Instant now) {
		this.planName = planName.length() > 160 ? planName.substring(0, 160) : planName;
		this.content = content;
		this.updatedAt = now;
	}

	public UUID getId() {
		return id;
	}

	public String getKind() {
		return kind;
	}

	public UUID getPlanId() {
		return planId;
	}

	public UUID getMemberId() {
		return memberId;
	}

	public String getPlanName() {
		return planName;
	}

	public LocalDate getTakenOn() {
		return takenOn;
	}

	public String getContent() {
		return content;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}
}
