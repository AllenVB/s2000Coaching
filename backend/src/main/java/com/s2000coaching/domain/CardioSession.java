package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/** One cardio session of a plan: when ("Pazartesi"), what ("Eğimli yürüyüş"), how long and how hard. */
@Entity
@Table(name = "cardio_session")
public class CardioSession {

	@Id
	private UUID id;

	@ManyToOne
	@JoinColumn(name = "plan_id", nullable = false)
	private CardioPlan plan;

	@Column(name = "display_order", nullable = false)
	private int displayOrder;

	@Column(name = "day_label", length = 40)
	private String dayLabel;

	@Column(nullable = false, length = 80)
	private String activity;

	@Column(name = "duration_minutes")
	private Integer durationMinutes;

	/** HAFIF, ORTA or YUKSEK; null when not said. */
	@Column(length = 12)
	private String intensity;

	@Column(length = 120)
	private String target;

	@Column(columnDefinition = "text")
	private String note;

	protected CardioSession() {
	}

	public CardioSession(UUID id, CardioPlan plan, int displayOrder, String dayLabel, String activity,
			Integer durationMinutes, String intensity, String target, String note) {
		this.id = id;
		this.plan = plan;
		this.displayOrder = displayOrder;
		this.dayLabel = dayLabel;
		this.activity = activity;
		this.durationMinutes = durationMinutes;
		this.intensity = intensity;
		this.target = target;
		this.note = note;
	}

	public UUID getId() {
		return id;
	}

	public int getDisplayOrder() {
		return displayOrder;
	}

	public String getDayLabel() {
		return dayLabel;
	}

	public String getActivity() {
		return activity;
	}

	public Integer getDurationMinutes() {
		return durationMinutes;
	}

	public String getIntensity() {
		return intensity;
	}

	public String getTarget() {
		return target;
	}

	public String getNote() {
		return note;
	}
}
