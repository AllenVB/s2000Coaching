package com.s2000coaching.analytics;

import java.util.Locale;
import java.util.regex.Pattern;

/** What kind of visitor a User-Agent describes, in coarse buckets only: the statistics never keep the string itself. */
public final class ClientClassifier {

	/** Crawlers, uptime monitors, link-preview fetchers and scripts: not people, so not counted. */
	private static final Pattern NOT_A_PERSON = Pattern.compile(
			"bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|whatsapp|telegram|"
					+ "preview|curl|wget|python|java/|okhttp|go-http|httpclient|axios|node-fetch|postman",
			Pattern.CASE_INSENSITIVE);

	private ClientClassifier() {
	}

	public static boolean isRobot(String userAgent) {
		return userAgent == null || userAgent.isBlank() || NOT_A_PERSON.matcher(userAgent).find();
	}

	/** {@code MOBILE}, {@code TABLET} or {@code DESKTOP}. */
	public static String device(String userAgent) {
		String ua = lower(userAgent);
		if (ua.contains("ipad") || ua.contains("tablet") || (ua.contains("android") && !ua.contains("mobile"))) {
			return "TABLET";
		}
		if (ua.contains("mobi") || ua.contains("iphone") || ua.contains("android")) {
			return "MOBILE";
		}
		return "DESKTOP";
	}

	/** The browser family; the order matters because most browsers also name Chrome or Safari. */
	public static String browser(String userAgent) {
		String ua = lower(userAgent);
		if (ua.contains("edg/") || ua.contains("edga/") || ua.contains("edgios/")) {
			return "Edge";
		}
		if (ua.contains("opr/") || ua.contains("opera")) {
			return "Opera";
		}
		if (ua.contains("samsungbrowser")) {
			return "Samsung";
		}
		if (ua.contains("firefox") || ua.contains("fxios")) {
			return "Firefox";
		}
		if (ua.contains("chrome") || ua.contains("crios")) {
			return "Chrome";
		}
		if (ua.contains("safari")) {
			return "Safari";
		}
		return "Diğer";
	}

	private static String lower(String value) {
		return value == null ? "" : value.toLowerCase(Locale.ROOT);
	}
}
