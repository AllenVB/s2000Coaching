package com.s2000coaching.domain;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** A cardio plan: a template when it has no member, otherwise one member's plan, of which one is active. */
@Entity
@Table(name = "cardio_plan")
public class CardioPlan {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id")
	private Member member;

	@Column(nullable = false, length = 120)
	private String name;

	@Column(columnDefinition = "text")
	private String note;

	@Column(nullable = false)
	private boolean active;

	/** The member has not been told about this plan yet; {@code PlanNoticeService} does once the coach is done editing. */
	@Column(name = "notice_pending", nullable = false)
	private boolean noticePending;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@OneToMany(mappedBy = "plan", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("displayOrder asc")
	private List<CardioSession> sessions = new ArrayList<>();

	protected CardioPlan() {
	}

	public CardioPlan(UUID id, Member member, String name, String note, boolean active, Instant now) {
		this.id = id;
		this.member = member;
		this.name = name;
		this.note = note;
		this.active = active;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public boolean isTemplate() {
		return member == null;
	}

	public boolean isNoticePending() {
		return noticePending;
	}

	public void setNoticePending(boolean noticePending) {
		this.noticePending = noticePending;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getNote() {
		return note;
	}

	public void setNote(String note) {
		this.note = note;
	}

	public boolean isActive() {
		return active;
	}

	public void setActive(boolean active) {
		this.active = active;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public void setUpdatedAt(Instant updatedAt) {
		this.updatedAt = updatedAt;
	}

	public List<CardioSession> getSessions() {
		return sessions;
	}
}
