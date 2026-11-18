package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * "Bugün nasılsın": the member's energy, sleep and motivation for one day, each 1 (bad) to 5 (good). One per member
 * per day; sent again the same day, it replaces the earlier answer.
 *
 * <p>Health data under KVKK like {@link CheckIn}: written only after the member's health-data consent.
 */
@Entity
@Table(name = "daily_mood")
public class DailyMood {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Column(nullable = false)
	private LocalDate day;

	@Column(nullable = false)
	private int energy;

	@Column(nullable = false)
	private int sleep;

	@Column(nullable = false)
	private int motivation;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected DailyMood() {
	}

	public DailyMood(UUID id, Member member, LocalDate day, Instant now) {
		this.id = id;
		this.member = member;
		this.day = day;
		this.createdAt = now;
		this.updatedAt = now;
	}

	public void fill(int energy, int sleep, int motivation, Instant now) {
		this.energy = energy;
		this.sleep = sleep;
		this.motivation = motivation;
		this.updatedAt = now;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public LocalDate getDay() {
		return day;
	}

	public int getEnergy() {
		return energy;
	}

	public int getSleep() {
		return sleep;
	}

	public int getMotivation() {
		return motivation;
	}
}
