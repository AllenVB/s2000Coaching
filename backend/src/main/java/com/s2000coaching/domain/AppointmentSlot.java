package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** A time the coach opened for a call; booked once {@code member} is set. */
@Entity
@Table(name = "appointment_slot")
public class AppointmentSlot {

	@Id
	private UUID id;

	@Column(name = "starts_at", nullable = false)
	private Instant startsAt;

	@Column(name = "duration_minutes", nullable = false)
	private int durationMinutes;

	@ManyToOne
	@JoinColumn(name = "member_id")
	private Member member;

	@Column(name = "booked_at")
	private Instant bookedAt;

	@Column(name = "meeting_link", length = 300)
	private String meetingLink;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "reminded_at")
	private Instant remindedAt;

	protected AppointmentSlot() {
	}

	public AppointmentSlot(UUID id, Instant startsAt, int durationMinutes, Instant createdAt) {
		this.id = id;
		this.startsAt = startsAt;
		this.durationMinutes = durationMinutes;
		this.createdAt = createdAt;
	}

	public void setMeetingLink(String meetingLink) {
		this.meetingLink = meetingLink;
	}

	public UUID getId() {
		return id;
	}

	public Instant getStartsAt() {
		return startsAt;
	}

	public int getDurationMinutes() {
		return durationMinutes;
	}

	public Member getMember() {
		return member;
	}

	public Instant getBookedAt() {
		return bookedAt;
	}

	public String getMeetingLink() {
		return meetingLink;
	}

	public Instant getRemindedAt() {
		return remindedAt;
	}
}
