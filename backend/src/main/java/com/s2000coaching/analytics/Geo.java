package com.s2000coaching.analytics;

/** A coarse place: ISO country code, and the region and city when the database knows them. Any part can be null. */
public record Geo(String country, String region, String city) {

	public static final Geo UNKNOWN = new Geo(null, null, null);
}
