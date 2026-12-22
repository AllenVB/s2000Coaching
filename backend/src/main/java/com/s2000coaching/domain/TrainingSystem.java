package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/**
 * A training system the coach keeps in a library (6'lı set, piramit, A-B-A ...): the principle in a few sentences and
 * the steps, one per line. A plan exercise can point at one so the student sees how to perform it.
 */
@Entity
@Table(name = "training_system")
public class TrainingSystem {

	@Id
	private UUID id;

	@Column(nullable = false, length = 80)
	private String name;

	@Column(nullable = false, columnDefinition = "text")
	private String principle;

	/** One step per line. */
	@Column(nullable = false, columnDefinition = "text")
	private String steps;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	protected TrainingSystem() {
	}

	public TrainingSystem(UUID id, String name, String principle, String steps, Instant createdAt) {
		this.id = id;
		this.name = name;
		this.principle = principle;
		this.steps = steps;
		this.createdAt = createdAt;
		this.updatedAt = createdAt;
	}

	public UUID getId() {
		return id;
	}

	public String getName() {
		return name;
	}

	public String getPrinciple() {
		return principle;
	}

	public String getSteps() {
		return steps;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}

	public void update(String name, String principle, String steps, Instant now) {
		this.name = name;
		this.principle = principle;
		this.steps = steps;
		this.updatedAt = now;
	}
}
