package com.s2000coaching.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Where a person who handed over their details came from. See changeset 075. */
@Entity
@Table(name = "acquisition")
public class Acquisition {

	@Id
	private UUID id;

	@Column(nullable = false, length = 8)
	private String kind;

	@Column(name = "subject_id", nullable = false)
	private UUID subjectId;

	@Column(name = "referrer_host", length = 120)
	private String referrerHost;

	@Column(name = "utm_source", length = 80)
	private String utmSource;

	@Column(name = "utm_medium", length = 80)
	private String utmMedium;

	@Column(name = "utm_campaign", length = 80)
	private String utmCampaign;

	@Column(name = "landing_path", length = 200)
	private String landingPath;

	@Column(length = 2)
	private String country;

	@Column(length = 80)
	private String region;

	@Column(length = 80)
	private String city;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	protected Acquisition() {
	}

	public Acquisition(UUID id, String kind, UUID subjectId, Source source, Geo geo, Instant createdAt) {
		this.id = id;
		this.kind = kind;
		this.subjectId = subjectId;
		this.referrerHost = source.referrerHost();
		this.utmSource = source.utmSource();
		this.utmMedium = source.utmMedium();
		this.utmCampaign = source.utmCampaign();
		this.landingPath = source.landingPath();
		this.country = geo.country();
		this.region = geo.region();
		this.city = geo.city();
		this.createdAt = createdAt;
	}

	public UUID getSubjectId() {
		return subjectId;
	}
}
