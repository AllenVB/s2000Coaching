package com.s2000coaching.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** One page view or one step towards buying on the public site. Holds no person; see changeset 074. */
@Entity
@Table(name = "site_visit")
public class SiteVisit {

	@Id
	private UUID id;

	@Column(name = "occurred_at", nullable = false)
	private Instant occurredAt;

	@Column(nullable = false)
	private LocalDate day;

	@Column(name = "visitor_hash", nullable = false, length = 32)
	private String visitorHash;

	@Column(nullable = false, length = 24)
	private String event;

	@Column(nullable = false, length = 200)
	private String path;

	@Column(name = "referrer_host", length = 120)
	private String referrerHost;

	@Column(name = "utm_source", length = 80)
	private String utmSource;

	@Column(name = "utm_medium", length = 80)
	private String utmMedium;

	@Column(name = "utm_campaign", length = 80)
	private String utmCampaign;

	@Column(nullable = false, length = 12)
	private String device;

	@Column(nullable = false, length = 24)
	private String browser;

	@Column(length = 2)
	private String country;

	@Column(length = 80)
	private String region;

	@Column(length = 80)
	private String city;

	protected SiteVisit() {
	}

	public SiteVisit(UUID id, Instant occurredAt, LocalDate day, String visitorHash, String event, String path,
			Source source, String device, String browser, Geo geo) {
		this.id = id;
		this.occurredAt = occurredAt;
		this.day = day;
		this.visitorHash = visitorHash;
		this.event = event;
		this.path = path;
		this.referrerHost = source.referrerHost();
		this.utmSource = source.utmSource();
		this.utmMedium = source.utmMedium();
		this.utmCampaign = source.utmCampaign();
		this.device = device;
		this.browser = browser;
		this.country = geo.country();
		this.region = geo.region();
		this.city = geo.city();
	}

	public String getEvent() {
		return event;
	}

	public String getPath() {
		return path;
	}

	public String getVisitorHash() {
		return visitorHash;
	}

	public String getReferrerHost() {
		return referrerHost;
	}

	public String getUtmSource() {
		return utmSource;
	}

	public String getDevice() {
		return device;
	}

	public String getBrowser() {
		return browser;
	}

	public String getCountry() {
		return country;
	}

	public String getCity() {
		return city;
	}
}
