package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * Checks a real location file (DB-IP City Lite or MaxMind GeoLite2 City) with the reader the server uses. The file is
 * not in the repository, so this runs only when one is given:
 *
 * <pre>GEOIP_TEST_DB=/path/to/file.mmdb ./gradlew test --tests '*GeoDatabaseFileTest'</pre>
 */
@EnabledIfEnvironmentVariable(named = "GEOIP_TEST_DB", matches = ".+")
class GeoDatabaseFileTest {

	private final MaxMindGeoLocator locator = new MaxMindGeoLocator(System.getenv("GEOIP_TEST_DB"));

	@Test
	void findsTheCountryAndACityForPublicAddresses() {
		Geo turkey = locator.locate("85.105.0.1");
		assertThat(turkey.country()).isEqualTo("TR");
		assertThat(turkey.city()).isNotBlank();

		Geo germany = locator.locate("80.150.6.143");
		assertThat(germany.country()).isEqualTo("DE");

		System.out.println("85.105.0.1 -> " + turkey + " | 80.150.6.143 -> " + germany);
	}

	@Test
	void namesWhoseDataItIs() {
		assertThat(locator.source()).isIn("DB-IP", "MaxMind");
	}

	@Test
	void privateAndBrokenAddressesStayUnknown() {
		assertThat(locator.locate("192.168.1.10")).isEqualTo(Geo.UNKNOWN);
		assertThat(locator.locate("127.0.0.1")).isEqualTo(Geo.UNKNOWN);
		assertThat(locator.locate("not-an-address")).isEqualTo(Geo.UNKNOWN);
	}
}
