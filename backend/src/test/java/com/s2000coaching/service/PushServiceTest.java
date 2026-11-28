package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.DeviceToken;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.PushSubscription;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.NativePushGateway;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.DeviceTokenRepository;
import com.s2000coaching.repository.PushSubscriptionRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PushServiceTest {

	@Mock
	private PushSubscriptionRepository repository;

	@Mock
	private PushGateway gateway;

	@Mock
	private DeviceTokenRepository deviceTokens;

	@Mock
	private NativePushGateway nativeGateway;

	@Mock
	private NativePushGateway androidGateway;

	private PushService service;
	@Mock
	private com.s2000coaching.repository.MemberNotificationRepository notifications;

	private Member member;

	@BeforeEach
	void setUp() {
		org.mockito.Mockito.lenient().when(nativeGateway.platform()).thenReturn(DeviceToken.IOS);
		org.mockito.Mockito.lenient().when(androidGateway.platform()).thenReturn(DeviceToken.ANDROID);
		service = new PushService(repository, gateway, deviceTokens, List.of(nativeGateway, androidGateway), notifications);
		member = new Member(UUID.randomUUID(), "a@example.com", "Ahmet", "+905551112233", 180, new BigDecimal("80"),
				"x", MemberStatus.ACTIVE, Instant.now());
	}

	private PushSubscription device(String endpoint) {
		return new PushSubscription(UUID.randomUUID(), member, endpoint, "p256", "auth", Instant.now());
	}

	@Test
	void shouldRefuseToSubscribeWhileNotificationsAreOff() {
		when(gateway.enabled()).thenReturn(false);

		assertThatThrownBy(() -> service.subscribe(member, "https://push.example/1", "k", "a"))
				.isInstanceOf(BadRequestException.class);
		verify(repository, never()).save(any());
	}

	@Test
	void shouldOnlyAcceptHttpsEndpoints() {
		when(gateway.enabled()).thenReturn(true);

		assertThatThrownBy(() -> service.subscribe(member, "http://internal.example/hook", "k", "a"))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldNotDuplicateADeviceThatSubscribesAgain() {
		when(gateway.enabled()).thenReturn(true);
		var existing = device("https://push.example/1");
		when(repository.findByEndpoint("https://push.example/1")).thenReturn(Optional.of(existing));

		service.subscribe(member, "https://push.example/1", "newkey", "newauth");

		assertThat(existing.getP256dh()).isEqualTo("newkey");
		verify(repository, never()).save(any());
	}

	@Test
	void shouldForgetADeviceThePushServiceSaysIsGoneAndStillReachTheOthers() {
		when(gateway.enabled()).thenReturn(true);
		var gone = device("https://push.example/gone");
		var alive = device("https://push.example/alive");
		when(repository.findAllByMemberId(member.getId())).thenReturn(List.of(gone, alive));
		when(gateway.send(org.mockito.ArgumentMatchers.eq("https://push.example/gone"), anyString(), anyString(),
				anyString(), anyString(), anyString())).thenReturn(PushGateway.Result.GONE);
		when(gateway.send(org.mockito.ArgumentMatchers.eq("https://push.example/alive"), anyString(), anyString(),
				anyString(), anyString(), anyString())).thenReturn(PushGateway.Result.SENT);

		assertThat(service.notify(member, "Başlık", "Gövde", "/uye")).isTrue();

		verify(repository).delete(gone);
		verify(repository, never()).delete(alive);
	}

	@Test
	void shouldReportNotDeliveredWhenTheGatewayIsOff() {
		when(gateway.enabled()).thenReturn(false);

		assertThat(service.notify(member, "t", "b", "/uye")).isFalse();
		verify(repository, never()).findAllByMemberId(any());
	}

	@Test
	void shouldSendToTheAppAndForgetAPhoneAppleSaysIsGone() {
		var kept = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, "a".repeat(64), Instant.now());
		var gone = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, "b".repeat(64), Instant.now());
		when(nativeGateway.enabled()).thenReturn(true);
		when(gateway.enabled()).thenReturn(false);
		when(deviceTokens.findAllByMemberId(member.getId())).thenReturn(List.of(kept, gone));
		when(notifications.countByMemberIdAndReadAtIsNull(member.getId())).thenReturn(3L);
		when(nativeGateway.send(kept.getToken(), "Başlık", "Metin", "/uye", 3)).thenReturn(PushGateway.Result.SENT);
		when(nativeGateway.send(gone.getToken(), "Başlık", "Metin", "/uye", 3)).thenReturn(PushGateway.Result.GONE);

		assertThat(service.notify(member, "Başlık", "Metin", "/uye")).isTrue();
		verify(deviceTokens).delete(gone);
		verify(deviceTokens, never()).delete(kept);
	}

	@Test
	void shouldRegisterAPhoneOnceAndMoveItToWhoeverSignsInOnIt() {
		when(nativeGateway.enabled()).thenReturn(true);
		String token = "c".repeat(64);
		when(deviceTokens.findByToken(token)).thenReturn(Optional.empty());
		service.registerDevice(member, token);
		verify(deviceTokens).save(any(DeviceToken.class));

		var other = new Member(UUID.randomUUID(), "b@example.com", "Ayşe", "+905551112244", 165, new BigDecimal("60"),
				"x", MemberStatus.ACTIVE, Instant.now());
		var existing = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, token, Instant.now());
		when(deviceTokens.findByToken(token)).thenReturn(Optional.of(existing));
		service.registerDevice(other, token);
		assertThat(existing.getMember()).isSameAs(other);
	}

	@Test
	void shouldRefuseAPhoneWhileAppNotificationsAreOffOrTheTokenIsNotOne() {
		assertThatThrownBy(() -> service.registerDevice(member, "a".repeat(64))).isInstanceOf(BadRequestException.class);
		when(nativeGateway.enabled()).thenReturn(true);
		assertThatThrownBy(() -> service.registerDevice(member, "not-a-token")).isInstanceOf(BadRequestException.class);
		verify(deviceTokens, never()).save(any());
	}

	@Test
	void shouldSendEachPhoneThroughItsOwnPlatformAndSkipOneWhoseServiceIsOff() {
		var iphone = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, "a".repeat(64), Instant.now());
		var android = new DeviceToken(UUID.randomUUID(), member, DeviceToken.ANDROID, "fcm:" + "x".repeat(150), Instant.now());
		when(gateway.enabled()).thenReturn(false);
		when(deviceTokens.findAllByMemberId(member.getId())).thenReturn(List.of(iphone, android));
		when(nativeGateway.enabled()).thenReturn(false);
		when(androidGateway.enabled()).thenReturn(true);
		when(androidGateway.send(eq(android.getToken()), eq("Başlık"), eq("Metin"), eq("/uye"), any())).thenReturn(PushGateway.Result.SENT);

		assertThat(service.notify(member, "Başlık", "Metin", "/uye")).isTrue();
		verify(nativeGateway, never()).send(anyString(), anyString(), anyString(), anyString(), any());
		// The iPhone stays registered: Apple being off on this server says nothing about the phone.
		verify(deviceTokens, never()).delete(any());
		assertThat(service.androidEnabled()).isTrue();
		assertThat(service.nativeEnabled()).isFalse();
	}

	@Test
	void shouldRegisterAnAndroidPhoneWithItsOwnTokenShape() {
		when(androidGateway.enabled()).thenReturn(true);
		String token = "dQw4w9WgXcQ:APA91b" + "Hk_9-zXy".repeat(18);
		when(deviceTokens.findByToken(token)).thenReturn(Optional.empty());
		service.registerDevice(member, token, "android");
		var saved = org.mockito.ArgumentCaptor.forClass(DeviceToken.class);
		verify(deviceTokens).save(saved.capture());
		assertThat(saved.getValue().getPlatform()).isEqualTo(DeviceToken.ANDROID);

		assertThatThrownBy(() -> service.registerDevice(member, "has spaces in it, not a token", "ANDROID"))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.registerDevice(member, token, "WINDOWS")).isInstanceOf(BadRequestException.class);
		// Apple is off here, so an iPhone cannot register even with a valid token.
		assertThatThrownBy(() -> service.registerDevice(member, "a".repeat(64), "IOS")).isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldLeaveTheIconAloneOnAPhoneWhereTheMemberTurnedTheNumberOff() {
		var numbered = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, "a".repeat(64), Instant.now());
		var plain = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, "b".repeat(64), Instant.now());
		plain.setBadge(false);
		when(nativeGateway.enabled()).thenReturn(true);
		when(gateway.enabled()).thenReturn(false);
		when(deviceTokens.findAllByMemberId(member.getId())).thenReturn(List.of(numbered, plain));
		when(notifications.countByMemberIdAndReadAtIsNull(member.getId())).thenReturn(2L);
		when(nativeGateway.send(anyString(), anyString(), anyString(), anyString(), any())).thenReturn(PushGateway.Result.SENT);

		service.notify(member, "Başlık", "Metin", "/uye");

		verify(nativeGateway).send(numbered.getToken(), "Başlık", "Metin", "/uye", 2);
		verify(nativeGateway).send(plain.getToken(), "Başlık", "Metin", "/uye", null);
	}

	@Test
	void shouldKeepAPhonesBadgeChoiceUntilItIsChangedAgain() {
		when(nativeGateway.enabled()).thenReturn(true);
		String token = "d".repeat(64);
		var existing = new DeviceToken(UUID.randomUUID(), member, DeviceToken.IOS, token, Instant.now());
		when(deviceTokens.findByToken(token)).thenReturn(Optional.of(existing));

		service.registerDevice(member, token, "IOS", false);
		assertThat(existing.isBadge()).isFalse();
		service.registerDevice(member, token, "IOS", null);
		assertThat(existing.isBadge()).isFalse();
		service.registerDevice(member, token, "IOS", true);
		assertThat(existing.isBadge()).isTrue();
	}
}
