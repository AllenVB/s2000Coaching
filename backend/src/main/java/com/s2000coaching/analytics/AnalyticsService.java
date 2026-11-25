package com.s2000coaching.analytics;

import com.s2000coaching.service.HourlyLimiter;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * First-party visit statistics for the public site, built to hold as little about a person as it can.
 *
 * <ul>
 * <li>The visitor is {@code HMAC(secret, day | address | browser string)}: the same person has a different value every
 * day, so nobody can be followed from one day to the next, and the address cannot be read back from it.</li>
 * <li>The address is used once, to look up a country and a city, and is not stored. The browser string is reduced to a
 * device kind and a browser family and is not stored either.</li>
 * <li>Only the public pages are measured. The member and management areas never are.</li>
 * <li>Robots, and anyone who has asked their browser not to be tracked, are not counted (the page does not even send).</li>
 * </ul>
 */
@Service
public class AnalyticsService {

	private static final Logger log = LoggerFactory.getLogger(AnalyticsService.class);

	/** Page views and the steps of buying; anything else is refused. */
	static final Set<String> EVENTS = Set.of("PAGEVIEW", "ENTRY", "PACKAGES_VIEW", "PACKAGE_ADD", "CHECKOUT_OPEN");
	static final int MAX_PER_HOUR = 600;
	private static final int LIST_LIMIT = 8;

	private final SiteVisitRepository visits;
	private final JdbcTemplate jdbc;
	private final GeoLocator geoLocator;
	private final Clock clock;
	private final ZoneId zone;
	private final byte[] secret;
	private final String ownHost;
	private final int retentionDays;
	private final HourlyLimiter limiter = new HourlyLimiter(MAX_PER_HOUR);

	public AnalyticsService(SiteVisitRepository visits, JdbcTemplate jdbc, GeoLocator geoLocator, Clock clock,
			@Value("${app.time-zone:Europe/Istanbul}") String zone,
			@Value("${app.analytics.salt:}") String salt, @Value("${app.public-url}") String publicUrl,
			@Value("${app.analytics.retention-days:400}") int retentionDays) {
		this.visits = visits;
		this.jdbc = jdbc;
		this.geoLocator = geoLocator;
		this.clock = clock;
		this.zone = ZoneId.of(zone.trim());
		// Without a configured secret a random one lives until the server restarts: the daily uniqueness still holds
		// within a run, and nothing about it can be recovered afterwards.
		this.secret = (salt == null || salt.isBlank() ? UUID.randomUUID().toString() : salt)
				.getBytes(StandardCharsets.UTF_8);
		this.ownHost = hostOf(publicUrl);
		this.retentionDays = retentionDays;
	}

	/** Records one measurement. Silent about everything it ignores, so a bot learns nothing from the reply. */
	@Transactional
	public void collect(CollectRequest request, String clientAddress, String userAgent) {
		String event = request.event().trim().toUpperCase(Locale.ROOT);
		if (!EVENTS.contains(event) || ClientClassifier.isRobot(userAgent)) {
			return;
		}
		String path = cleanPath(request.path());
		if (path == null) {
			return;
		}
		Instant now = Instant.now(clock);
		if (!limiter.tryAcquire(clientAddress == null ? "?" : clientAddress, now)) {
			return;
		}
		LocalDate day = now.atZone(zone).toLocalDate();
		boolean entry = Boolean.TRUE.equals(request.entry());
		Source source = entry ? sourceOf(request.referrer(), request.utmSource(), request.utmMedium(),
				request.utmCampaign(), path) : Source.NONE;
		// An entry is the first page of a visit; it is stored as ENTRY and counts as a page view too.
		String stored = entry && "PAGEVIEW".equals(event) ? "ENTRY" : event;
		Geo geo = "ENTRY".equals(stored) ? geoLocator.locate(clientAddress) : Geo.UNKNOWN;
		visits.save(new SiteVisit(UUID.randomUUID(), now, day, visitorHash(day, clientAddress, userAgent), stored, path,
				source, ClientClassifier.device(userAgent), ClientClassifier.browser(userAgent), geo));
	}

	/** Where a form submitter came from, from the same tags the page keeps for the visit. */
	public Source sourceOf(String referrer, String utmSource, String utmMedium, String utmCampaign, String landingPath) {
		String host = hostOf(referrer);
		if (host != null && host.equals(ownHost)) {
			host = null;
		}
		return new Source(cut(host, 120), clean(utmSource, 80), clean(utmMedium, 80), clean(utmCampaign, 80),
				cut(landingPath, 200));
	}

	@Transactional(readOnly = true)
	public AnalyticsSummary summary(int requestedDays) {
		int days = Math.min(Math.max(requestedDays, 1), 365);
		LocalDate to = LocalDate.now(clock.withZone(zone));
		LocalDate from = to.minusDays(days - 1L);

		Map<LocalDate, long[]> byDay = jdbc.query("""
				select day, count(distinct visitor_hash) as visitors,
				       count(*) filter (where event in ('PAGEVIEW', 'ENTRY')) as page_views
				from site_visit where day >= ? group by day""",
				(rs, i) -> Map.entry(rs.getDate("day").toLocalDate(),
						new long[] { rs.getLong("visitors"), rs.getLong("page_views") }),
				java.sql.Date.valueOf(from)).stream()
				.collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
		List<AnalyticsSummary.Day> daily = new ArrayList<>();
		long visitors = 0;
		long pageViews = 0;
		for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
			long[] v = byDay.getOrDefault(d, new long[] { 0, 0 });
			daily.add(new AnalyticsSummary.Day(d, v[0], v[1]));
			visitors += v[0];
			pageViews += v[1];
		}
		long visitCount = count("select count(*) from site_visit where day >= ? and event = 'ENTRY'", from);

		return new AnalyticsSummary(days, from, to, !geoIsEmpty(from), geoLocator.source(),
				new AnalyticsSummary.Totals(visitors, visitCount, pageViews), daily,
				top("path", "event in ('PAGEVIEW','ENTRY')", from),
				sources(from),
				top("country", "event = 'ENTRY' and country is not null", from),
				top("city", "event = 'ENTRY' and city is not null", from),
				top("device", "event = 'ENTRY'", from),
				top("browser", "event = 'ENTRY'", from),
				funnel(from, visitors));
	}

	/** The newest people who left their details, with where they came from. */
	@Transactional(readOnly = true)
	public List<AcquisitionRow> recentAcquisitions(int limit) {
		return jdbc.query("""
				select a.id, a.kind, a.subject_id, a.referrer_host, a.utm_source, a.utm_campaign, a.landing_path,
				       a.country, a.region, a.city, a.created_at,
				       coalesce(l.full_name, m.full_name) as name,
				       coalesce(l.email, m.email) as email,
				       coalesce(l.phone, m.phone) as phone,
				       coalesce(l.status, m.status) as status,
				       exists (select 1 from customer_order o where o.member_id = m.id and o.status = 'PAID') as paid
				from acquisition a
				left join lead l on a.kind = 'LEAD' and l.id = a.subject_id
				left join member m on a.kind = 'MEMBER' and m.id = a.subject_id
				order by a.created_at desc limit ?""",
				(rs, i) -> new AcquisitionRow((UUID) rs.getObject("id"), rs.getString("kind"),
						(UUID) rs.getObject("subject_id"), rs.getString("name"), rs.getString("email"),
						rs.getString("phone"), rs.getString("status"), rs.getBoolean("paid"),
						label(rs.getString("utm_source"), rs.getString("referrer_host")), rs.getString("landing_path"),
						rs.getString("country"), rs.getString("region"), rs.getString("city"),
						rs.getTimestamp("created_at").toInstant()),
				Math.min(Math.max(limit, 1), 200));
	}

	/** Old measurements are not kept for ever. */
	@Scheduled(cron = "${app.cleanup.cron}")
	@Transactional
	public void purge() {
		int removed = visits.deleteOlderThan(Instant.now(clock).minus(Duration.ofDays(retentionDays)));
		if (removed > 0) {
			log.info("Ziyaret istatistikleri: {} eski kayıt silindi", removed);
		}
	}

	// --- queries -------------------------------------------------------------------------------------------------

	private List<AnalyticsSummary.Count> sources(LocalDate from) {
		return jdbc.query("""
				select coalesce(nullif(utm_source, ''), referrer_host, 'Doğrudan') as label, count(*) as n
				from site_visit where day >= ? and event = 'ENTRY'
				group by 1 order by n desc limit ?""",
				(rs, i) -> new AnalyticsSummary.Count(rs.getString("label"), rs.getLong("n")),
				java.sql.Date.valueOf(from), LIST_LIMIT);
	}

	private List<AnalyticsSummary.Count> top(String column, String where, LocalDate from) {
		// column and where are literals chosen in this class, never request input.
		return jdbc.query("select " + column + " as label, count(*) as n from site_visit where day >= ? and " + where
				+ " group by 1 order by n desc limit ?",
				(rs, i) -> new AnalyticsSummary.Count(rs.getString("label"), rs.getLong("n")),
				java.sql.Date.valueOf(from), LIST_LIMIT);
	}

	private AnalyticsSummary.Funnel funnel(LocalDate from, long visitors) {
		Instant since = from.atStartOfDay(zone).toInstant();
		return new AnalyticsSummary.Funnel(visitors, perPersonPerDay("PACKAGES_VIEW", from),
				perPersonPerDay("PACKAGE_ADD", from), perPersonPerDay("CHECKOUT_OPEN", from),
				count("select count(*) from lead where created_at >= ?", since),
				count("select count(*) from member where created_at >= ?", since),
				count("select count(*) from customer_order where status = 'PAID' and paid_at >= ?", since));
	}

	private long perPersonPerDay(String event, LocalDate from) {
		Long n = jdbc.queryForObject("""
				select count(distinct (day::text || visitor_hash)) from site_visit where day >= ? and event = ?""",
				Long.class, java.sql.Date.valueOf(from), event);
		return n == null ? 0 : n;
	}

	private boolean geoIsEmpty(LocalDate from) {
		return count("select count(*) from site_visit where day >= ? and event = 'ENTRY' and country is not null",
				from) == 0;
	}

	private long count(String sql, LocalDate from) {
		Long n = jdbc.queryForObject(sql, Long.class, java.sql.Date.valueOf(from));
		return n == null ? 0 : n;
	}

	private long count(String sql, Instant since) {
		Long n = jdbc.queryForObject(sql, Long.class, java.sql.Timestamp.from(since));
		return n == null ? 0 : n;
	}

	// --- small helpers -------------------------------------------------------------------------------------------

	String visitorHash(LocalDate day, String address, String userAgent) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(secret, "HmacSHA256"));
			byte[] digest = mac.doFinal((day + "|" + address + "|" + userAgent).getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest).substring(0, 32);
		}
		catch (java.security.GeneralSecurityException ex) {
			throw new IllegalStateException(ex);
		}
	}

	/** A path of the public site, without query or fragment; null for anything that is not one. */
	static String cleanPath(String raw) {
		if (raw == null) {
			return null;
		}
		String path = raw.trim();
		int cut = indexOfAny(path, '?', '#');
		if (cut >= 0) {
			path = path.substring(0, cut);
		}
		if (!path.startsWith("/") || path.length() > 200 || path.startsWith("/uye") || path.startsWith("/yonetim")
				|| path.startsWith("/api")) {
			return null;
		}
		return path.chars().anyMatch(Character::isISOControl) ? null : path;
	}

	private static int indexOfAny(String text, char a, char b) {
		int i = text.indexOf(a);
		int j = text.indexOf(b);
		return i < 0 ? j : j < 0 ? i : Math.min(i, j);
	}

	static String hostOf(String url) {
		if (url == null || url.isBlank()) {
			return null;
		}
		try {
			String host = URI.create(url.trim()).getHost();
			if (host == null) {
				return null;
			}
			host = host.toLowerCase(Locale.ROOT);
			return host.startsWith("www.") ? host.substring(4) : host;
		}
		catch (IllegalArgumentException ex) {
			return null;
		}
	}

	private static String clean(String value, int max) {
		if (value == null) {
			return null;
		}
		String cleaned = value.trim().chars().filter((c) -> !Character.isISOControl(c))
				.collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append).toString();
		return cut(cleaned.isBlank() ? null : cleaned, max);
	}

	private static String cut(String value, int max) {
		if (value == null) {
			return null;
		}
		return value.length() <= max ? value : value.substring(0, max);
	}

	private static String label(String utmSource, String referrerHost) {
		if (utmSource != null && !utmSource.isBlank()) {
			return utmSource;
		}
		return referrerHost != null ? referrerHost : "Doğrudan";
	}
}
