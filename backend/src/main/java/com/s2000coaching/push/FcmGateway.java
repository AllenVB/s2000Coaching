package com.s2000coaching.push;

import com.s2000coaching.domain.DeviceToken;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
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
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/**
 * Notifications to the Android app through Firebase Cloud Messaging (the HTTP v1 API). Off, and silent, until the
 * Firebase project's service-account key is configured (FCM_SERVICE_ACCOUNT: the downloaded JSON, as it is or
 * base64-encoded).
 *
 * <p>The key signs a short JWT that Google trades for an access token; the token is reused for 50 minutes (Google's
 * last an hour). Like the other gateways, a message carries a title, a short body and the path to open, never health
 * data, since Google's servers carry it.
 */
@Component
public class FcmGateway implements NativePushGateway {

	private static final Logger log = LoggerFactory.getLogger(FcmGateway.class);
	private static final Duration TOKEN_LIFETIME = Duration.ofMinutes(50);
	private static final String SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
	private static final String TOKEN_URI = "https://oauth2.googleapis.com/token";
	private static final ObjectMapper JSON = JsonMapper.builder().build();

	/** The network call, swappable in tests. */
	interface Transport {
		Response post(URI uri, Map<String, String> headers, String body) throws IOException, InterruptedException;
	}

	record Response(int status, String body) {
	}

	private final String projectId;
	private final String clientEmail;
	private final PrivateKey key;
	private final Transport transport;
	private final Clock clock;
	private String accessToken;
	private Instant tokenMadeAt;

	@Autowired
	public FcmGateway(@Value("${app.fcm.service-account:}") String serviceAccount) {
		this(serviceAccount, httpTransport(), Clock.systemUTC());
	}

	FcmGateway(String serviceAccount, Transport transport, Clock clock) {
		this.transport = transport;
		this.clock = clock;
		String project = null;
		String email = null;
		PrivateKey parsed = null;
		if (serviceAccount != null && !serviceAccount.isBlank()) {
			try {
				JsonNode account = JSON.readTree(decode(serviceAccount.trim()));
				project = account.path("project_id").asString();
				email = account.path("client_email").asString();
				parsed = parseKey(account.path("private_key").asString());
				if (project.isBlank() || email.isBlank()) {
					throw new IllegalArgumentException("project_id or client_email missing");
				}
			} catch (RuntimeException | GeneralSecurityException e) {
				log.error("Firebase hizmet hesabı anahtarı okunamadı; Android bildirimleri kapalı: {}", e.getMessage());
				parsed = null;
			}
		}
		this.projectId = project;
		this.clientEmail = email;
		this.key = parsed;
	}

	@Override
	public String platform() {
		return DeviceToken.ANDROID;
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
		Map<String, Object> notification = new LinkedHashMap<>();
		notification.put("title", title);
		notification.put("body", body);
		Map<String, Object> message = new LinkedHashMap<>();
		message.put("token", deviceToken);
		message.put("notification", notification);
		// The app reads the path from the data when the notification is tapped (pushNotificationActionPerformed).
		message.put("data", Map.of("url", url == null ? "/uye" : url));
		Map<String, Object> androidNotification = new LinkedHashMap<>();
		androidNotification.put("sound", "default");
		// The number some launchers show on the icon; Android itself shows a dot while a notification is unread.
		if (badge != null && badge > 0) {
			androidNotification.put("notification_count", badge);
		}
		message.put("android", Map.of("priority", "HIGH", "notification", androidNotification));
		try {
			Response response = transport.post(
					URI.create("https://fcm.googleapis.com/v1/projects/" + projectId + "/messages:send"),
					Map.of("authorization", "Bearer " + currentAccessToken(), "content-type", "application/json; charset=UTF-8"),
					JSON.writeValueAsString(Map.of("message", message)));
			return interpret(response);
		} catch (IOException | GeneralSecurityException | IllegalStateException e) {
			log.warn("Firebase gönderimi başarısız: {}", e.getMessage());
			return PushGateway.Result.FAILED;
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return PushGateway.Result.FAILED;
		}
	}

	/**
	 * 404 UNREGISTERED: the app was removed or the token replaced. 400 for a token Google does not recognise is the same
	 * thing from our side: the device will never get anything through it again.
	 */
	static PushGateway.Result interpret(Response response) {
		if (response.status() == 200) {
			return PushGateway.Result.SENT;
		}
		String reason = response.body() == null ? "" : response.body();
		if (response.status() == 404 || reason.contains("UNREGISTERED")
				|| (response.status() == 400 && reason.contains("registration token"))) {
			return PushGateway.Result.GONE;
		}
		log.warn("Firebase {} döndü: {}", response.status(), reason.length() > 300 ? reason.substring(0, 300) : reason);
		return PushGateway.Result.FAILED;
	}

	synchronized String currentAccessToken() throws GeneralSecurityException, IOException, InterruptedException {
		Instant now = clock.instant();
		if (accessToken == null || tokenMadeAt.plus(TOKEN_LIFETIME).isBefore(now)) {
			Response response = transport.post(URI.create(TOKEN_URI),
					Map.of("content-type", "application/x-www-form-urlencoded"),
					"grant_type=" + URLEncoder.encode("urn:ietf:params:oauth:grant-type:jwt-bearer", StandardCharsets.UTF_8)
							+ "&assertion=" + signJwt(now));
			if (response.status() != 200) {
				throw new IllegalStateException("Google erişim belirteci vermedi (" + response.status() + ")");
			}
			String token = JSON.readTree(response.body()).path("access_token").asString();
			if (token.isBlank()) {
				throw new IllegalStateException("Google erişim belirteci boş döndü");
			}
			accessToken = token;
			tokenMadeAt = now;
		}
		return accessToken;
	}

	String signJwt(Instant now) throws GeneralSecurityException {
		Base64.Encoder base64 = Base64.getUrlEncoder().withoutPadding();
		String header = base64.encodeToString("{\"alg\":\"RS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
		Map<String, Object> claims = new LinkedHashMap<>();
		claims.put("iss", clientEmail);
		claims.put("scope", SCOPE);
		claims.put("aud", TOKEN_URI);
		claims.put("iat", now.getEpochSecond());
		claims.put("exp", now.plus(Duration.ofHours(1)).getEpochSecond());
		String payload = base64.encodeToString(JSON.writeValueAsString(claims).getBytes(StandardCharsets.UTF_8));
		Signature signer = Signature.getInstance("SHA256withRSA");
		signer.initSign(key);
		signer.update((header + "." + payload).getBytes(StandardCharsets.US_ASCII));
		return header + "." + payload + "." + base64.encodeToString(signer.sign());
	}

	/** The JSON as downloaded, or the same base64-encoded (easier to keep on one line in an .env file). */
	static String decode(String value) {
		if (value.startsWith("{")) {
			return value;
		}
		return new String(Base64.getDecoder().decode(value.replaceAll("\\s", "")), StandardCharsets.UTF_8);
	}

	static PrivateKey parseKey(String pem) throws GeneralSecurityException {
		String base64 = pem.replace("\\n", "\n")
				.replace("-----BEGIN PRIVATE KEY-----", "")
				.replace("-----END PRIVATE KEY-----", "")
				.replaceAll("\\s", "");
		return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(base64)));
	}

	private static Transport httpTransport() {
		HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
		return (uri, headers, body) -> {
			HttpRequest.Builder request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15))
					.POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
			headers.forEach(request::header);
			HttpResponse<String> response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
			return new Response(response.statusCode(), response.body());
		};
	}
}
