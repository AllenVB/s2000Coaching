package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ClientClassifierTest {

	private static final String IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 "
			+ "(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
	private static final String WINDOWS_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
			+ "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

	@ParameterizedTest
	@ValueSource(strings = { "Googlebot/2.1 (+http://www.google.com/bot.html)", "curl/8.0", "python-requests/2.31",
			"WhatsApp/2.23", "facebookexternalhit/1.1", "UptimeRobot/2.0", "Mozilla/5.0 HeadlessChrome/120", "" })
	void shouldTreatCrawlersMonitorsAndScriptsAsNotAPerson(String userAgent) {
		assertThat(ClientClassifier.isRobot(userAgent)).isTrue();
	}

	@Test
	void shouldTreatNoUserAgentAsNotAPerson() {
		assertThat(ClientClassifier.isRobot(null)).isTrue();
	}

	@Test
	void shouldCountRealBrowsersAsPeople() {
		assertThat(ClientClassifier.isRobot(IPHONE)).isFalse();
		assertThat(ClientClassifier.isRobot(WINDOWS_CHROME)).isFalse();
	}

	@Test
	void shouldTellDevicesApart() {
		assertThat(ClientClassifier.device(IPHONE)).isEqualTo("MOBILE");
		assertThat(ClientClassifier.device(WINDOWS_CHROME)).isEqualTo("DESKTOP");
		assertThat(ClientClassifier.device("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).isEqualTo("TABLET");
		assertThat(ClientClassifier.device("Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit Chrome/120 Safari"))
				.isEqualTo("TABLET");
		assertThat(ClientClassifier.device("Mozilla/5.0 (Linux; Android 13; Pixel 7) Chrome/120 Mobile Safari"))
				.isEqualTo("MOBILE");
	}

	@Test
	void shouldNameTheBrowserFamilyNotTheEngine() {
		assertThat(ClientClassifier.browser(WINDOWS_CHROME)).isEqualTo("Chrome");
		assertThat(ClientClassifier.browser(IPHONE)).isEqualTo("Safari");
		assertThat(ClientClassifier.browser(WINDOWS_CHROME + " Edg/120.0")).isEqualTo("Edge");
		assertThat(ClientClassifier.browser("Mozilla/5.0 Gecko/20100101 Firefox/120.0")).isEqualTo("Firefox");
		assertThat(ClientClassifier.browser("Mozilla/5.0 CriOS/120 Mobile Safari")).isEqualTo("Chrome");
	}
}
