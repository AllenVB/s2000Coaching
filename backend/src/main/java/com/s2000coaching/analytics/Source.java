package com.s2000coaching.analytics;

/**
 * How a visitor found the site: the site they came from (host only, never the full address) and the campaign tags in
 * the link. All parts are optional; a visitor who typed the address or used a bookmark has none.
 */
public record Source(String referrerHost, String utmSource, String utmMedium, String utmCampaign, String landingPath) {

	public static final Source NONE = new Source(null, null, null, null, null);
}
