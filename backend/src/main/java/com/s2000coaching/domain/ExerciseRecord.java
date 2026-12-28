package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * One workout's strongest set of one exercise: a point of the progress chart. It belongs to the member and the
 * catalogue exercise, not to a plan, so it outlives the programme it was lifted in.
 */
@Entity
@Table(name = "exercise_record")
public class ExerciseRecord {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@ManyToOne
	@JoinColumn(name = "exercise_id", nullable = false)
	private Exercise exercise;

	/** The workout that wrote it, so correcting that workout corrects the record. The workout may be gone since. */
	@Column(name = "source_log_id", nullable = false)
	private UUID sourceLogId;

	/** The plan day's name at the time; the day itself may be gone since. */
	@Column(name = "day_name", nullable = false, length = 200)
	private String dayName;

	@Column(name = "performed_on", nullable = false)
	private LocalDate performedOn;

	@Column(name = "weight_kg", nullable = false, precision = 6, scale = 2)
	private BigDecimal weightKg;

	@Column(nullable = false)
	private int reps;

	@Column(name = "one_rep_max_kg", nullable = false, precision = 8, scale = 1)
	private BigDecimal oneRepMaxKg;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected ExerciseRecord() {
	}

	public ExerciseRecord(UUID id, WorkoutLog log, Exercise exercise, BigDecimal weightKg, int reps,
			BigDecimal oneRepMaxKg, Instant createdAt) {
		this.id = id;
		this.member = log.getMember();
		this.exercise = exercise;
		this.sourceLogId = log.getId();
		this.dayName = log.getDay().getName();
		this.performedOn = log.getPerformedOn();
		this.createdAt = createdAt;
		correct(weightKg, reps, oneRepMaxKg);
	}

	/** The workout was saved again with other numbers. */
	public void correct(BigDecimal weightKg, int reps, BigDecimal oneRepMaxKg) {
		this.weightKg = weightKg;
		this.reps = reps;
		this.oneRepMaxKg = oneRepMaxKg;
	}

	public UUID getId() {
		return id;
	}

	public Member getMember() {
		return member;
	}

	public Exercise getExercise() {
		return exercise;
	}

	public UUID getSourceLogId() {
		return sourceLogId;
	}

	public String getDayName() {
		return dayName;
	}

	public LocalDate getPerformedOn() {
		return performedOn;
	}

	public BigDecimal getWeightKg() {
		return weightKg;
	}

	public int getReps() {
		return reps;
	}

	public BigDecimal getOneRepMaxKg() {
		return oneRepMaxKg;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}
}
