package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GeoSourceTest {

	@Test
	void tellsDbIpFromMaxMindByTheDatabaseType() {
		assertThat(MaxMindGeoLocator.sourceOf("DBIP-City-Lite")).isEqualTo("DB-IP");
		assertThat(MaxMindGeoLocator.sourceOf("GeoLite2-City")).isEqualTo("MaxMind");
		assertThat(MaxMindGeoLocator.sourceOf(null)).isNull();
	}

	@Test
	void withoutAFileThereIsNoSource() {
		assertThat(new MaxMindGeoLocator("").source()).isNull();
		assertThat(new MaxMindGeoLocator("/no/such/file.mmdb").source()).isNull();
	}
}
