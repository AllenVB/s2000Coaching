package com.s2000coaching.analytics;

/** Looks up where an address is. It never stores the address and never calls out to anything. */
public interface GeoLocator {

	Geo locate(String address);
}
