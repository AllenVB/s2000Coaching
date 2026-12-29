package com.s2000coaching.service;

import com.s2000coaching.repository.ClientErrorRepository;
import com.s2000coaching.web.dto.ClientErrorResponse;
import com.s2000coaching.web.dto.ReportClientErrorRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The app's crash record, kept here instead of with an outside service. Reports come without a login (the app can
 * fail before one), so what a stranger could write is bounded: few per address and hour, a ceiling for everyone
 * together, and no more than {@link #MAX_DISTINCT} different errors. Beyond that they are dropped without an answer,
 * since the app can do nothing about it.
 */
@Service
public class ClientErrorService {

	static final int MAX_PER_ADDRESS_AND_HOUR = 30;
	static final int MAX_PER_HOUR = 1000;
	static final int MAX_DISTINCT = 300;
	static final Duration RETENTION = Duration.ofDays(90);

	private static final int MAX_MESSAGE = 500;
	private static final int MAX_STACK = 4000;
	private static final int MAX_SCREEN = 120;
	private static final int MAX_PLATFORM = 20;
	private static final int MAX_VERSION = 40;
	private static final int STACK_LINES_IN_FINGERPRINT = 3;

	private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+");
	/** Ten digits and up, as a phone number is written; a place in the bundle ("1:1234567") is shorter and stays. */
	private static final Pattern PHONE = Pattern.compile("\\+?\\d(?:[ ()-]{0,2}\\d){9,}");

	private final ClientErrorRepository repository;
	private final HourlyLimiter perAddress = new HourlyLimiter(MAX_PER_ADDRESS_AND_HOUR);
	private final HourlyLimiter overall = new HourlyLimiter(MAX_PER_HOUR);
	private final Clock clock;

	public ClientErrorService(ClientErrorRepository repository, Clock clock) {
		this.repository = repository;
		this.clock = clock;
	}

	@Transactional
	public void report(ReportClientErrorRequest request, String clientAddress) {
		Instant now = Instant.now(clock);
		// The shared ceiling first: past it, no new addresses are remembered either.
		if (!overall.tryAcquire("", now) || !perAddress.tryAcquire(clientAddress, now)) {
			return;
		}
		String message = clean(request.message(), MAX_MESSAGE);
		String stack = clean(request.stack(), MAX_STACK);
		String platform = clean(request.platform(), MAX_PLATFORM);
		String appVersion = clean(request.appVersion(), MAX_VERSION);
		String fingerprint = fingerprint(message, stack, platform, appVersion);
		if (repository.count() >= MAX_DISTINCT && !repository.existsByFingerprint(fingerprint)) {
			return;
		}
		repository.record(UUID.randomUUID(), fingerprint, message, stack, clean(request.screen(), MAX_SCREEN), platform,
				appVersion, request.fatal(), now);
	}

	@Transactional(readOnly = true)
	public List<ClientErrorResponse> list() {
		return repository.findTop100ByOrderByLastSeenAtDesc().stream().map(ClientErrorResponse::from).toList();
	}

	/** The coach has dealt with it; if it happens again it comes back as a new one. */
	@Transactional
	public void delete(UUID id) {
		repository.deleteById(id);
	}

	@Scheduled(cron = "${app.cleanup.cron}")
	@Transactional
	public void purge() {
		repository.deleteByLastSeenAtBefore(Instant.now(clock).minus(RETENTION));
	}

	/** Without what could name a person, without the null character the database refuses, and cut to length. */
	static String clean(String text, int max) {
		if (text == null || text.isBlank()) {
			return null;
		}
		String safe = text.length() > max * 4 ? text.substring(0, max * 4) : text;
		safe = safe.replace("\u0000", "").trim();
		safe = PHONE.matcher(EMAIL.matcher(safe).replaceAll("[e-posta]")).replaceAll("[numara]");
		return safe.length() > max ? safe.substring(0, max) : safe;
	}

	private static String fingerprint(String message, String stack, String platform, String appVersion) {
		String top = stack == null ? "" : stack.lines().limit(STACK_LINES_IN_FINGERPRINT).collect(Collectors.joining("\n"));
		String text = String.join("|", message, top, platform, appVersion == null ? "" : appVersion);
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException("SHA-256 is part of every Java runtime", e);
		}
	}
}
