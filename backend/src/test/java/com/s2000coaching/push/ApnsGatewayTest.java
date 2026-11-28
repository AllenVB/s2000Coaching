package com.s2000coaching.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ApnsGatewayTest {

	private record Sent(URI uri, Map<String, String> headers, String body) {
	}

	private final List<Sent> sent = new ArrayList<>();
	private ApnsGateway.Response reply = new ApnsGateway.Response(200, "");
	private KeyPair keys;
	private String pem;

	@BeforeEach
	void setUp() throws Exception {
		KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
		generator.initialize(new ECGenParameterSpec("secp256r1"));
		keys = generator.generateKeyPair();
		// As it sits in an .env line: the .p8 text with its line breaks written as \n.
		String body = Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII))
				.encodeToString(keys.getPrivate().getEncoded());
		pem = ("-----BEGIN PRIVATE KEY-----\n" + body + "\n-----END PRIVATE KEY-----").replace("\n", "\\n");
	}

	private ApnsGateway gateway(String key, boolean production, Instant now) {
		return new ApnsGateway("KEY123", "TEAM456", "me.s2000coaching.app", key, production, (uri, headers, body) -> {
			sent.add(new Sent(uri, headers, body));
			return reply;
		}, Clock.fixed(now, ZoneOffset.UTC));
	}

	@Test
	void shouldStayOffWithoutAKeyAndSendNothing() {
		ApnsGateway off = gateway("", true, Instant.now());
		assertThat(off.enabled()).isFalse();
		assertThat(off.send("a".repeat(64), "t", "b", "/uye")).isEqualTo(PushGateway.Result.FAILED);
		assertThat(sent).isEmpty();
	}

	@Test
	void shouldSendASignedAlertToTheDevice() throws Exception {
		ApnsGateway apns = gateway(pem, true, Instant.parse("2026-11-16T10:00:00Z"));
		assertThat(apns.enabled()).isTrue();

		assertThat(apns.send("ab".repeat(32), "Yeni mesaj", "Koçun \"cevap\" yazdı", "/uye/mesajlar"))
				.isEqualTo(PushGateway.Result.SENT);

		Sent request = sent.getFirst();
		assertThat(request.uri()).hasToString("https://api.push.apple.com/3/device/" + "ab".repeat(32));
		assertThat(request.headers()).containsEntry("apns-topic", "me.s2000coaching.app")
				.containsEntry("apns-push-type", "alert");
		assertThat(request.body()).isEqualTo(
				"{\"aps\":{\"alert\":{\"title\":\"Yeni mesaj\",\"body\":\"Koçun \\\"cevap\\\" yazdı\"},\"sound\":\"default\"},\"url\":\"/uye/mesajlar\"}");

		String jwt = request.headers().get("authorization").substring("bearer ".length());
		String[] parts = jwt.split("\\.");
		Base64.Decoder decoder = Base64.getUrlDecoder();
		assertThat(new String(decoder.decode(parts[0]), StandardCharsets.UTF_8)).isEqualTo("{\"alg\":\"ES256\",\"kid\":\"KEY123\"}");
		assertThat(new String(decoder.decode(parts[1]), StandardCharsets.UTF_8))
				.isEqualTo("{\"iss\":\"TEAM456\",\"iat\":" + Instant.parse("2026-11-16T10:00:00Z").getEpochSecond() + "}");
		byte[] signature = decoder.decode(parts[2]);
		assertThat(signature).hasSize(64);
		Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
		verifier.initVerify(keys.getPublic());
		verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
		assertThat(verifier.verify(signature)).isTrue();
	}

	@Test
	void shouldPutTheUnreadCountOnTheIconOnlyWhenGivenOne() throws Exception {
		ApnsGateway apns = gateway(pem, true, Instant.now());
		apns.send("a".repeat(64), "t", "b", "/uye", 4);
		apns.send("a".repeat(64), "t", "b", "/uye", null);

		assertThat(sent.get(0).body()).contains("\"sound\":\"default\",\"badge\":4}");
		assertThat(sent.get(1).body()).doesNotContain("badge");
	}

	@Test
	void shouldReuseTheSignedTokenForAWhile() throws Exception {
		ApnsGateway apns = gateway(pem, false, Instant.now());
		assertThat(apns.currentJwt()).isEqualTo(apns.currentJwt());
		apns.send("a".repeat(64), "t", "b", "/");
		assertThat(sent.getFirst().uri().getHost()).isEqualTo("api.sandbox.push.apple.com");
	}

	@Test
	void shouldTellAGonePhoneFromAPassingFailure() {
		assertThat(ApnsGateway.interpret(new ApnsGateway.Response(410, "{\"reason\":\"Unregistered\"}")))
				.isEqualTo(PushGateway.Result.GONE);
		assertThat(ApnsGateway.interpret(new ApnsGateway.Response(400, "{\"reason\":\"BadDeviceToken\"}")))
				.isEqualTo(PushGateway.Result.GONE);
		assertThat(ApnsGateway.interpret(new ApnsGateway.Response(429, "{\"reason\":\"TooManyRequests\"}")))
				.isEqualTo(PushGateway.Result.FAILED);
		assertThat(ApnsGateway.interpret(new ApnsGateway.Response(500, null))).isEqualTo(PushGateway.Result.FAILED);
	}

	@Test
	void shouldStayOffWhenTheKeyIsUnreadable() {
		assertThat(gateway("-----BEGIN PRIVATE KEY-----\\nbm90IGEga2V5\\n-----END PRIVATE KEY-----", true, Instant.now()).enabled())
				.isFalse();
	}
}
