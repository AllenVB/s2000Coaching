package com.s2000coaching.analytics;

/** Looks up where an address is. It never stores the address and never calls out to anything. */
public interface GeoLocator {

	Geo locate(String address);

	/**
	 * Whose data the lookups come from, for the attribution its licence asks for: "DB-IP", "MaxMind", or null when there
	 * is no database.
	 */
	default String source() {
		return null;
	}
}
