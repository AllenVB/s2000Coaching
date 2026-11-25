package com.s2000coaching.analytics;

import com.maxmind.geoip2.DatabaseReader;
import com.maxmind.geoip2.model.CityResponse;
import java.io.File;
import java.net.InetAddress;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Country and city from an IP-to-city file in MaxMind's format on this machine ({@code app.analytics.geoip-database}):
 * DB-IP's free "IP to City Lite" (what deploy/setup-geoip.sh installs and renews monthly) or MaxMind's GeoLite2 City.
 * The file is not part of the repository. Without it every lookup answers "unknown" and the statistics simply have no
 * places in them; nothing else changes. The lookup is a local read: the address leaves this process nowhere.
 */
@Component
public class MaxMindGeoLocator implements GeoLocator {

	private static final Logger log = LoggerFactory.getLogger(MaxMindGeoLocator.class);

	private final DatabaseReader reader;

	private final String source;

	public MaxMindGeoLocator(@Value("${app.analytics.geoip-database:}") String path) {
		DatabaseReader opened = null;
		if (path != null && !path.isBlank()) {
			File file = new File(path.trim());
			if (file.isFile()) {
				try {
					opened = new DatabaseReader.Builder(file).build();
					log.info("GeoIP veritabanı açıldı: {}", file);
				}
				catch (Exception ex) {
					log.warn("GeoIP veritabanı açılamadı ({}); konum bilgisi tutulmayacak.", file, ex);
				}
			}
			else {
				log.warn("GeoIP veritabanı bulunamadı: {}; konum bilgisi tutulmayacak.", file);
			}
		}
		this.reader = opened;
		this.source = opened == null ? null : sourceOf(opened.getMetadata().getDatabaseType());
	}

	/** "DBIP-City-Lite" is DB-IP's; "GeoLite2-City" and MaxMind's other types are MaxMind's. */
	static String sourceOf(String databaseType) {
		if (databaseType == null) {
			return null;
		}
		return databaseType.toLowerCase(java.util.Locale.ROOT).contains("dbip") ? "DB-IP" : "MaxMind";
	}

	@Override
	public String source() {
		return source;
	}

	@Override
	public Geo locate(String address) {
		if (reader == null || address == null || address.isBlank()) {
			return Geo.UNKNOWN;
		}
		try {
			InetAddress inet = InetAddress.getByName(address.trim());
			if (inet.isAnyLocalAddress() || inet.isLoopbackAddress() || inet.isSiteLocalAddress()
					|| inet.isLinkLocalAddress()) {
				return Geo.UNKNOWN;
			}
			Optional<CityResponse> found = reader.tryCity(inet);
			if (found.isEmpty()) {
				return Geo.UNKNOWN;
			}
			CityResponse city = found.get();
			return new Geo(cut(city.getCountry().getIsoCode(), 2), cut(city.getMostSpecificSubdivision().getName(), 80),
					cut(city.getCity().getName(), 80));
		}
		catch (Exception ex) {
			return Geo.UNKNOWN;
		}
	}

	private static String cut(String value, int max) {
		if (value == null || value.isBlank()) {
			return null;
		}
		return value.length() <= max ? value : value.substring(0, max);
	}
}
