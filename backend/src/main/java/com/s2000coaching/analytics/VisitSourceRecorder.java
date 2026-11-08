package com.s2000coaching.analytics;

import jakarta.servlet.http.HttpServletRequest;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Reads the {@code X-Visit-Source} header the page adds to a pre-assessment request or a sign-up (the referrer and
 * campaign tags of the visit, kept by the browser for the length of the visit, percent-encoded JSON) and records where
 * the person came from. A missing, oversized or malformed header records the place only; it never fails the request.
 */
@Component
public class VisitSourceRecorder {

	public static final String HEADER = "X-Visit-Source";
	private static final int MAX_HEADER = 1200;

	private final AnalyticsService analytics;
	private final AcquisitionService acquisitions;
	private final ObjectMapper objectMapper;

	public VisitSourceRecorder(AnalyticsService analytics, AcquisitionService acquisitions, ObjectMapper objectMapper) {
		this.analytics = analytics;
		this.acquisitions = acquisitions;
		this.objectMapper = objectMapper;
	}

	public void afterLead(UUID leadId, HttpServletRequest http) {
		if (leadId != null) {
			acquisitions.recordLead(leadId, parse(http.getHeader(HEADER)), addressOf(http));
		}
	}

	public void afterRegistration(String email, HttpServletRequest http) {
		acquisitions.recordMemberByEmail(email, parse(http.getHeader(HEADER)), addressOf(http));
	}

	Source parse(String header) {
		if (header == null || header.isBlank() || header.length() > MAX_HEADER) {
			return Source.NONE;
		}
		try {
			JsonNode json = objectMapper.readTree(URLDecoder.decode(header, StandardCharsets.UTF_8));
			return analytics.sourceOf(text(json, "referrer"), text(json, "utmSource"), text(json, "utmMedium"),
					text(json, "utmCampaign"), text(json, "landing"));
		}
		catch (RuntimeException ex) {
			return Source.NONE;
		}
	}

	public static String addressOf(HttpServletRequest http) {
		String forwarded = http.getHeader("X-Forwarded-For");
		if (forwarded != null && !forwarded.isBlank()) {
			return forwarded.split(",")[0].trim();
		}
		return http.getRemoteAddr();
	}

	private static String text(JsonNode json, String field) {
		JsonNode value = json.get(field);
		return value == null || !value.isString() ? null : value.asString();
	}
}
