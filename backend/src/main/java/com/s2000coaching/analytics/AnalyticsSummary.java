package com.s2000coaching.analytics;

import java.time.LocalDate;
import java.util.List;

/**
 * What the coach's "Ziyaretçiler" page shows. {@code geoSource} names whose IP-to-city data is in use ("DB-IP",
 * "MaxMind"), for the attribution its licence asks for; null without a database.
 */
public record AnalyticsSummary(int days, LocalDate from, LocalDate to, boolean geoAvailable, String geoSource, Totals totals,
		List<Day> daily, List<Count> pages, List<Count> sources, List<Count> countries, List<Count> cities,
		List<Count> devices, List<Count> browsers, Funnel funnel) {

	/** {@code visitors} counts a person once per day; {@code visits} is one per arrival; {@code pageViews} is every page. */
	public record Totals(long visitors, long visits, long pageViews) {
	}

	public record Day(LocalDate date, long visitors, long pageViews) {
	}

	public record Count(String label, long count) {
	}

	/** The first four are per person per day from the measurements; the last three come from the coach's own records. */
	public record Funnel(long visitors, long viewedPackages, long addedPackage, long openedCheckout, long leads,
			long registrations, long paidOrders) {
	}
}
