package com.s2000coaching.push;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Notifications to the iOS app through Apple's push service (APNs), signed with a token key (.p8) from the Apple
 * Developer account. Off, and silent, until the key is configured (APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY).
 *
 * <p>Like Web Push, the payload is a title, a short body and the path to open; never health data, since Apple's
 * servers carry it. The signed token is reused for 50 minutes: Apple refuses one older than an hour, and one made for
 * every message gets the connection throttled.
 */
@Component
public class ApnsGateway implements NativePushGateway {

	private static final Logger log = LoggerFactory.getLogger(ApnsGateway.class);
	private static final Duration TOKEN_LIFETIME = Duration.ofMinutes(50);

	/** The network call, swappable in tests. */
	interface Transport {
		Response post(URI uri, Map<String, String> headers, String body) throws IOException, InterruptedException;
	}

	record Response(int status, String body) {
	}

	private final String keyId;
	private final String teamId;
	private final String bundleId;
	private final String host;
	private final PrivateKey key;
	private final Transport transport;
	private final Clock clock;
	private String jwt;
	private Instant jwtMadeAt;

	@Autowired
	public ApnsGateway(@Value("${app.apns.key-id:}") String keyId, @Value("${app.apns.team-id:}") String teamId,
			@Value("${app.apns.bundle-id:me.s2000coaching.app}") String bundleId,
			@Value("${app.apns.private-key:}") String privateKey, @Value("${app.apns.production:true}") boolean production) {
		this(keyId, teamId, bundleId, privateKey, production, httpTransport(), Clock.systemUTC());
	}

	ApnsGateway(String keyId, String teamId, String bundleId, String privateKey, boolean production, Transport transport,
			Clock clock) {
		this.keyId = keyId.trim();
		this.teamId = teamId.trim();
		this.bundleId = bundleId.trim();
		// TestFlight and App Store builds use the production service; a build run from Xcode uses the sandbox.
		this.host = production ? "https://api.push.apple.com" : "https://api.sandbox.push.apple.com";
		this.transport = transport;
		this.clock = clock;
		PrivateKey parsed = null;
		if (!this.keyId.isEmpty() && !this.teamId.isEmpty() && !privateKey.isBlank()) {
			try {
				parsed = parseKey(privateKey);
			} catch (GeneralSecurityException | IllegalArgumentException e) {
				log.error("APNs anahtarı okunamadı; uygulama bildirimleri kapalı.", e);
			}
		}
		this.key = parsed;
	}

	@Override
	public String platform() {
		return com.s2000coaching.domain.DeviceToken.IOS;
	}

	@Override
	public boolean enabled() {
		return key != null;
	}

	@Override
	public PushGateway.Result send(String deviceToken, String title, String body, String url, Integer badge) {
		if (key == null) {
			return PushGateway.Result.FAILED;
		}
		String payload = "{\"aps\":{\"alert\":{\"title\":" + quote(title) + ",\"body\":" + quote(body)
				+ "},\"sound\":\"default\"" + (badge == null ? "" : ",\"badge\":" + Math.max(0, badge)) + "},\"url\":"
				+ quote(url) + "}";
		try {
			Response response = transport.post(URI.create(host + "/3/device/" + deviceToken),
					Map.of("authorization", "bearer " + currentJwt(), "apns-topic", bundleId, "apns-push-type", "alert",
							"apns-priority", "10"),
					payload);
			return interpret(response);
		} catch (IOException | GeneralSecurityException e) {
			log.warn("APNs gönderimi başarısız: {}", e.getMessage());
			return PushGateway.Result.FAILED;
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return PushGateway.Result.FAILED;
		}
	}

	/** 410, or a token Apple does not recognise for this app: the app was deleted or the token replaced. */
	static PushGateway.Result interpret(Response response) {
		if (response.status() == 200) {
			return PushGateway.Result.SENT;
		}
		String reason = response.body() == null ? "" : response.body();
		if (response.status() == 410 || reason.contains("BadDeviceToken") || reason.contains("DeviceTokenNotForTopic")
				|| reason.contains("Unregistered")) {
			return PushGateway.Result.GONE;
		}
		log.warn("APNs {} döndü: {}", response.status(), reason);
		return PushGateway.Result.FAILED;
	}

	synchronized String currentJwt() throws GeneralSecurityException {
		Instant now = clock.instant();
		if (jwt == null || jwtMadeAt.plus(TOKEN_LIFETIME).isBefore(now)) {
			jwt = signJwt(now);
			jwtMadeAt = now;
		}
		return jwt;
	}

	private String signJwt(Instant now) throws GeneralSecurityException {
		Base64.Encoder base64 = Base64.getUrlEncoder().withoutPadding();
		String header = base64.encodeToString(("{\"alg\":\"ES256\",\"kid\":" + quote(keyId) + "}").getBytes(StandardCharsets.UTF_8));
		String claims = base64.encodeToString(("{\"iss\":" + quote(teamId) + ",\"iat\":" + now.getEpochSecond() + "}")
				.getBytes(StandardCharsets.UTF_8));
		// P1363: the signature as the two fixed 32-byte halves a JWT wants, not Java's default ASN.1 form.
		Signature signer = Signature.getInstance("SHA256withECDSAinP1363Format");
		signer.initSign(key);
		signer.update((header + "." + claims).getBytes(StandardCharsets.US_ASCII));
		return header + "." + claims + "." + base64.encodeToString(signer.sign());
	}

	/** The .p8 file's text; also accepted with its line breaks written as \n, the way an .env line holds it. */
	static PrivateKey parseKey(String pem) throws GeneralSecurityException {
		String base64 = pem.replace("\\n", "\n")
				.replace("-----BEGIN PRIVATE KEY-----", "")
				.replace("-----END PRIVATE KEY-----", "")
				.replaceAll("\\s", "");
		return KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(base64)));
	}

	private static String quote(String value) {
		StringBuilder out = new StringBuilder("\"");
		for (char c : (value == null ? "" : value).toCharArray()) {
			switch (c) {
				case '"' -> out.append("\\\"");
				case '\\' -> out.append("\\\\");
				case '\n' -> out.append("\\n");
				case '\r' -> out.append("\\r");
				case '\t' -> out.append("\\t");
				default -> {
					if (c < 0x20) {
						out.append(String.format("\\u%04x", (int) c));
					} else {
						out.append(c);
					}
				}
			}
		}
		return out.append('"').toString();
	}

	private static Transport httpTransport() {
		HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_2)
				.connectTimeout(Duration.ofSeconds(10)).build();
		return (uri, headers, body) -> {
			HttpRequest.Builder request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15))
					.POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
			headers.forEach(request::header);
			HttpResponse<String> response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
			return new Response(response.statusCode(), response.body());
		};
	}
}
