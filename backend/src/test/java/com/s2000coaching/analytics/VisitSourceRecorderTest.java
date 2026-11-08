package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class VisitSourceRecorderTest {

	private final AnalyticsService analytics = new AnalyticsService(mock(SiteVisitRepository.class),
			mock(org.springframework.jdbc.core.JdbcTemplate.class), mock(GeoLocator.class),
			java.time.Clock.systemUTC(), "Europe/Istanbul", "s", "https://s2000coaching.me", 400);
	private final VisitSourceRecorder recorder = new VisitSourceRecorder(analytics, mock(AcquisitionService.class),
			JsonMapper.builder().build());

	private static String header(String json) {
		return URLEncoder.encode(json, StandardCharsets.UTF_8);
	}

	@Test
	void shouldReadTheSourceTheBrowserSent() {
		Source source = recorder.parse(header("""
				{"referrer":"https://www.instagram.com/x","utmSource":"instagram","utmCampaign":"kasim","landing":"/"}"""));

		assertThat(source.referrerHost()).isEqualTo("instagram.com");
		assertThat(source.utmSource()).isEqualTo("instagram");
		assertThat(source.utmCampaign()).isEqualTo("kasim");
		assertThat(source.landingPath()).isEqualTo("/");
	}

	@Test
	void shouldTreatMissingMalformedAndOversizedHeadersAsNoSource() {
		assertThat(recorder.parse(null)).isEqualTo(Source.NONE);
		assertThat(recorder.parse("  ")).isEqualTo(Source.NONE);
		assertThat(recorder.parse(header("not json"))).isEqualTo(Source.NONE);
		assertThat(recorder.parse("x".repeat(5000))).isEqualTo(Source.NONE);
	}
}
