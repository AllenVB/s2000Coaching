package com.s2000coaching.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class FcmGatewayTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();
	private static final Instant NOW = Instant.parse("2026-11-22T10:00:00Z");

	record Call(URI uri, Map<String, String> headers, String body) {
	}

	private final List<Call> calls = new ArrayList<>();
	private final AtomicReference<FcmGateway.Response> sendAnswer = new AtomicReference<>(new FcmGateway.Response(200, "{}"));
	private final KeyPair keys = rsa();

	private static KeyPair rsa() {
		try {
			KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
			generator.initialize(2048);
			return generator.generateKeyPair();
		} catch (Exception e) {
			throw new IllegalStateException(e);
		}
	}

	private String serviceAccount() {
		String pem = "-----BEGIN PRIVATE KEY-----\n"
				+ Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(keys.getPrivate().getEncoded())
				+ "\n-----END PRIVATE KEY-----\n";
		return JSON.writeValueAsString(Map.of("type", "service_account", "project_id", "s2000-coaching",
				"client_email", "push@s2000-coaching.iam.gserviceaccount.com", "private_key", pem));
	}

	private FcmGateway gateway(String account, Clock clock) {
		return new FcmGateway(account, (uri, headers, body) -> {
			calls.add(new Call(uri, headers, body));
			if (uri.toString().equals("https://oauth2.googleapis.com/token")) {
				return new FcmGateway.Response(200, "{\"access_token\":\"ya29.test\",\"expires_in\":3599}");
			}
			return sendAnswer.get();
		}, clock);
	}

	@Test
	void sendsTheMessageWithASignedTokenAndReusesIt() throws Exception {
		FcmGateway fcm = gateway(serviceAccount(), Clock.fixed(NOW, ZoneOffset.UTC));
		assertThat(fcm.enabled()).isTrue();
		assertThat(fcm.platform()).isEqualTo("ANDROID");

		assertThat(fcm.send("device-token-1", "Koçundan yeni mesaj", "Okumak için dokun.", "/uye/mesajlar"))
				.isEqualTo(PushGateway.Result.SENT);
		assertThat(fcm.send("device-token-2", "Başlık", "Metin", "/uye")).isEqualTo(PushGateway.Result.SENT);

		// One token exchange, two sends.
		assertThat(calls).extracting(call -> call.uri().getHost())
				.containsExactly("oauth2.googleapis.com", "fcm.googleapis.com", "fcm.googleapis.com");

		String assertion = java.net.URLDecoder.decode(calls.get(0).body().split("assertion=")[1], StandardCharsets.UTF_8);
		String[] parts = assertion.split("\\.");
		Signature verifier = Signature.getInstance("SHA256withRSA");
		verifier.initVerify(keys.getPublic());
		verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
		assertThat(verifier.verify(Base64.getUrlDecoder().decode(parts[2]))).isTrue();
		JsonNode claims = JSON.readTree(Base64.getUrlDecoder().decode(parts[1]));
		assertThat(claims.path("iss").asString()).isEqualTo("push@s2000-coaching.iam.gserviceaccount.com");
		assertThat(claims.path("scope").asString()).isEqualTo("https://www.googleapis.com/auth/firebase.messaging");
		assertThat(claims.path("aud").asString()).isEqualTo("https://oauth2.googleapis.com/token");
		assertThat(claims.path("exp").asLong() - claims.path("iat").asLong()).isEqualTo(3600);

		Call send = calls.get(1);
		assertThat(send.uri().toString()).isEqualTo("https://fcm.googleapis.com/v1/projects/s2000-coaching/messages:send");
		assertThat(send.headers().get("authorization")).isEqualTo("Bearer ya29.test");
		JsonNode message = JSON.readTree(send.body()).path("message");
		assertThat(message.path("token").asString()).isEqualTo("device-token-1");
		assertThat(message.path("notification").path("title").asString()).isEqualTo("Koçundan yeni mesaj");
		assertThat(message.path("data").path("url").asString()).isEqualTo("/uye/mesajlar");
		assertThat(message.path("android").path("priority").asString()).isEqualTo("HIGH");
	}

	@Test
	void givesLaunchersTheUnreadCountWhenThereIsOne() throws Exception {
		FcmGateway fcm = gateway(serviceAccount(), Clock.fixed(NOW, ZoneOffset.UTC));
		fcm.send("device-token-1", "a", "b", "/uye", 5);
		fcm.send("device-token-1", "a", "b", "/uye", null);

		JsonNode counted = JSON.readTree(calls.get(1).body()).path("message").path("android").path("notification");
		JsonNode plain = JSON.readTree(calls.get(2).body()).path("message").path("android").path("notification");
		assertThat(counted.path("notification_count").asInt()).isEqualTo(5);
		assertThat(plain.has("notification_count")).isFalse();
		assertThat(plain.path("sound").asString()).isEqualTo("default");
	}

	@Test
	void asksForANewTokenAfterFiftyMinutes() {
		var now = new AtomicReference<>(NOW);
		Clock clock = new Clock() {
			public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
			public Clock withZone(java.time.ZoneId zone) { return this; }
			public Instant instant() { return now.get(); }
		};
		FcmGateway fcm = gateway(serviceAccount(), clock);
		fcm.send("t", "a", "b", "/uye");
		now.set(NOW.plus(Duration.ofMinutes(51)));
		fcm.send("t", "a", "b", "/uye");
		assertThat(calls).filteredOn(call -> call.uri().getHost().equals("oauth2.googleapis.com")).hasSize(2);
	}

	@Test
	void forgetsAPhoneGoogleSaysIsGoneAndKeepsOneOnOtherErrors() {
		assertThat(FcmGateway.interpret(new FcmGateway.Response(404, "{\"error\":{\"status\":\"NOT_FOUND\",\"details\":[{\"errorCode\":\"UNREGISTERED\"}]}}")))
				.isEqualTo(PushGateway.Result.GONE);
		assertThat(FcmGateway.interpret(new FcmGateway.Response(400, "{\"error\":{\"message\":\"The registration token is not a valid FCM registration token\"}}")))
				.isEqualTo(PushGateway.Result.GONE);
		assertThat(FcmGateway.interpret(new FcmGateway.Response(503, "unavailable"))).isEqualTo(PushGateway.Result.FAILED);
		assertThat(FcmGateway.interpret(new FcmGateway.Response(401, "{}"))).isEqualTo(PushGateway.Result.FAILED);
	}

	@Test
	void takesTheKeyAsDownloadedOrAsBase64AndStaysOffWithoutAUsableOne() {
		String base64 = Base64.getEncoder().encodeToString(serviceAccount().getBytes(StandardCharsets.UTF_8));
		assertThat(gateway(base64, Clock.systemUTC()).enabled()).isTrue();
		assertThat(gateway("", Clock.systemUTC()).enabled()).isFalse();
		assertThat(gateway("{\"project_id\":\"x\"}", Clock.systemUTC()).enabled()).isFalse();
		assertThat(gateway("not json at all", Clock.systemUTC()).enabled()).isFalse();
		FcmGateway off = gateway("", Clock.systemUTC());
		assertThat(off.send("t", "a", "b", "/uye")).isEqualTo(PushGateway.Result.FAILED);
		assertThat(calls).isEmpty();
	}
}
