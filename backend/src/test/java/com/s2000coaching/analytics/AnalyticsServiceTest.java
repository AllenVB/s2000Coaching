package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;

class AnalyticsServiceTest {

	private static final String PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
			+ "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

	private SiteVisitRepository visits;
	private GeoLocator geo;
	private AnalyticsService service;

	@BeforeEach
	void setUp() {
		visits = mock(SiteVisitRepository.class);
		geo = mock(GeoLocator.class);
		when(geo.locate(any())).thenReturn(new Geo("TR", "İstanbul", "İstanbul"));
		Clock clock = Clock.fixed(Instant.parse("2026-11-08T12:00:00Z"), ZoneOffset.UTC);
		service = new AnalyticsService(visits, mock(JdbcTemplate.class), geo, clock, "Europe/Istanbul", "secret",
				"https://s2000coaching.me", 400);
	}

	private SiteVisit collected(CollectRequest request, String address, String userAgent) {
		service.collect(request, address, userAgent);
		ArgumentCaptor<SiteVisit> saved = ArgumentCaptor.forClass(SiteVisit.class);
		verify(visits).save(saved.capture());
		return saved.getValue();
	}

	@Test
	void shouldStoreTheFirstPageOfAVisitWithItsSourceAndPlace() {
		SiteVisit visit = collected(new CollectRequest("PAGEVIEW", "/", "https://www.instagram.com/some/post?x=1",
				"instagram", "bio", "kasim", true), "88.230.1.1", PHONE);

		assertThat(visit.getEvent()).isEqualTo("ENTRY");
		assertThat(visit.getReferrerHost()).isEqualTo("instagram.com");
		assertThat(visit.getUtmSource()).isEqualTo("instagram");
		assertThat(visit.getDevice()).isEqualTo("MOBILE");
		assertThat(visit.getBrowser()).isEqualTo("Safari");
		assertThat(visit.getCountry()).isEqualTo("TR");
		assertThat(visit.getCity()).isEqualTo("İstanbul");
	}

	@Test
	void shouldNotKeepTheSiteItselfAsAReferrer() {
		SiteVisit visit = collected(new CollectRequest("PAGEVIEW", "/", "https://s2000coaching.me/hesaplayicilar", null,
				null, null, true), "1.2.3.4", PHONE);

		assertThat(visit.getReferrerHost()).isNull();
	}

	@Test
	void shouldLookUpAPlaceOnlyForTheFirstPageAndStoreNoSourceOnLaterOnes() {
		SiteVisit visit = collected(new CollectRequest("PAGEVIEW", "/hesaplayicilar?x=1#top", "https://google.com", "g",
				null, null, false), "1.2.3.4", PHONE);

		assertThat(visit.getEvent()).isEqualTo("PAGEVIEW");
		assertThat(visit.getPath()).isEqualTo("/hesaplayicilar");
		assertThat(visit.getReferrerHost()).isNull();
		assertThat(visit.getCountry()).isNull();
		verify(geo, never()).locate(any());
	}

	@Test
	void shouldIgnoreRobotsUnknownEventsAndThePrivateAreas() {
		service.collect(new CollectRequest("PAGEVIEW", "/", null, null, null, null, true), "1.2.3.4", "Googlebot/2.1");
		service.collect(new CollectRequest("DROP TABLE", "/", null, null, null, null, true), "1.2.3.4", PHONE);
		service.collect(new CollectRequest("PAGEVIEW", "/uye/profil", null, null, null, null, true), "1.2.3.4", PHONE);
		service.collect(new CollectRequest("PAGEVIEW", "/yonetim", null, null, null, null, true), "1.2.3.4", PHONE);
		service.collect(new CollectRequest("PAGEVIEW", "/api/admin/x", null, null, null, null, true), "1.2.3.4", PHONE);
		service.collect(new CollectRequest("PAGEVIEW", "no-slash", null, null, null, null, true), "1.2.3.4", PHONE);

		verify(visits, never()).save(any());
	}

	@Test
	void shouldGiveTheSamePersonTheSameValueOnlyWithinADayAndNeverShowTheAddress() {
		LocalDate today = LocalDate.parse("2026-11-08");
		String first = service.visitorHash(today, "88.230.1.1", PHONE);

		assertThat(service.visitorHash(today, "88.230.1.1", PHONE)).isEqualTo(first);
		assertThat(service.visitorHash(today.plusDays(1), "88.230.1.1", PHONE)).isNotEqualTo(first);
		assertThat(service.visitorHash(today, "88.230.1.2", PHONE)).isNotEqualTo(first);
		assertThat(first).hasSize(32).doesNotContain("88.230.1.1");
	}

	@Test
	void shouldStopRecordingAnAddressThatFloodsTheEndpoint() {
		for (int i = 0; i < AnalyticsService.MAX_PER_HOUR + 20; i++) {
			service.collect(new CollectRequest("PAGEVIEW", "/", null, null, null, null, false), "9.9.9.9", PHONE);
		}

		verify(visits, org.mockito.Mockito.times(AnalyticsService.MAX_PER_HOUR)).save(any());
	}

	@Test
	void shouldCleanCampaignTagsAndPaths() {
		Source source = service.sourceOf("not a url", "  face\u0000book ", "x".repeat(200), "", "/a".repeat(300));

		assertThat(source.referrerHost()).isNull();
		assertThat(source.utmSource()).isEqualTo("facebook");
		assertThat(source.utmMedium()).hasSize(80);
		assertThat(source.utmCampaign()).isNull();
		assertThat(source.landingPath()).hasSize(200);
		assertThat(AnalyticsService.cleanPath("/yasal/kvkk?x=1")).isEqualTo("/yasal/kvkk");
		assertThat(AnalyticsService.cleanPath("//evil")).isEqualTo("//evil");
	}
}
