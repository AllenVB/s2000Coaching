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
 * Country and city from a MaxMind GeoLite2 City file on this machine ({@code app.analytics.geoip-database}). The file
 * is not part of the repository: MaxMind asks for a free account and licence to download it, and updates it twice a
 * week. Without the file every lookup answers "unknown" and the statistics simply have no places in them; nothing else
 * changes. The lookup is a local read: the address leaves this process nowhere.
 */
@Component
public class MaxMindGeoLocator implements GeoLocator {

	private static final Logger log = LoggerFactory.getLogger(MaxMindGeoLocator.class);

	private final DatabaseReader reader;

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
