package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.CoachDeviceToken;
import com.s2000coaching.domain.CoachPushSubscription;
import com.s2000coaching.domain.DeviceToken;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.push.NativePushGateway;
import com.s2000coaching.push.PushGateway;
import com.s2000coaching.repository.CoachDeviceTokenRepository;
import com.s2000coaching.repository.CoachPushSubscriptionRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CoachPushServiceTest {

	private static final String IOS_TOKEN = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";
	private static final String ANDROID_TOKEN = "fcm-token:APA91bExampleTokenValue_123";

	@Mock
	private CoachPushSubscriptionRepository subscriptions;

	@Mock
	private PushGateway webGateway;

	@Mock
	private CoachDeviceTokenRepository devices;

	@Mock
	private NativePushGateway apns;

	@Mock
	private NativePushGateway fcm;

	private CoachPushService service;
	private final UUID coachId = UUID.randomUUID();

	@BeforeEach
	void setUp() {
		lenient().when(apns.platform()).thenReturn(DeviceToken.IOS);
		lenient().when(fcm.platform()).thenReturn(DeviceToken.ANDROID);
		service = new CoachPushService(subscriptions, webGateway, devices, List.of(apns, fcm));
	}

	@Nested
	class RegisterDevice {

		@Test
		void shouldSaveANewIphoneOfTheCoach() {
			when(apns.enabled()).thenReturn(true);
			when(devices.findByToken(IOS_TOKEN)).thenReturn(Optional.empty());

			service.registerDevice(coachId, IOS_TOKEN, "ios");

			var saved = ArgumentCaptor.forClass(CoachDeviceToken.class);
			verify(devices).save(saved.capture());
			assertThat(saved.getValue().getCoachId()).isEqualTo(coachId);
			assertThat(saved.getValue().getPlatform()).isEqualTo(DeviceToken.IOS);
			assertThat(saved.getValue().getToken()).isEqualTo(IOS_TOKEN);
		}

		@Test
		void shouldMoveAKnownPhoneToTheCoachSigningIn() {
			when(fcm.enabled()).thenReturn(true);
			var existing = new CoachDeviceToken(UUID.randomUUID(), UUID.randomUUID(), DeviceToken.ANDROID, ANDROID_TOKEN, Instant.now());
			when(devices.findByToken(ANDROID_TOKEN)).thenReturn(Optional.of(existing));

			service.registerDevice(coachId, ANDROID_TOKEN, "ANDROID");

			assertThat(existing.getCoachId()).isEqualTo(coachId);
			verify(devices, never()).save(any());
		}

		@Test
		void shouldRefuseWhenThePlatformIsNotSetUp() {
			when(apns.enabled()).thenReturn(false);

			assertThatThrownBy(() -> service.registerDevice(coachId, IOS_TOKEN, "IOS"))
					.isInstanceOf(BadRequestException.class)
					.hasMessage("Bildirimler şu an kapalı.");
			verify(devices, never()).save(any());
		}

		@Test
		void shouldRefuseAnUnknownPlatformOrAMalformedToken() {
			assertThatThrownBy(() -> service.registerDevice(coachId, IOS_TOKEN, "WINDOWS"))
					.isInstanceOf(BadRequestException.class)
					.hasMessage("Bilinmeyen cihaz türü.");
			when(apns.enabled()).thenReturn(true);
			assertThatThrownBy(() -> service.registerDevice(coachId, "not hex!", "IOS"))
					.isInstanceOf(BadRequestException.class)
					.hasMessage("Geçersiz cihaz anahtarı.");
		}

		@Test
		void shouldForgetOnlyThisCoachsPhone() {
			service.unregisterDevice(coachId, IOS_TOKEN);

			verify(devices).deleteByTokenAndCoachId(IOS_TOKEN, coachId);
		}
	}

	@Nested
	class SendToAll {

		@Test
		void shouldReachPhonesEvenWhenBrowserNotificationsAreOff() {
			var phone = new CoachDeviceToken(UUID.randomUUID(), coachId, DeviceToken.IOS, IOS_TOKEN, Instant.now());
			when(devices.findAll()).thenReturn(List.of(phone));
			when(apns.enabled()).thenReturn(true);
			when(apns.send(IOS_TOKEN, "Ayşe yazdı", "Yeni mesaj", "/yonetim/mesajlar")).thenReturn(PushGateway.Result.SENT);
			when(webGateway.enabled()).thenReturn(false);

			int sent = service.sendToAll("Ayşe yazdı", "Yeni mesaj", "/yonetim/mesajlar");

			assertThat(sent).isEqualTo(1);
			verify(subscriptions, never()).findAll();
		}

		@Test
		void shouldDropAPhoneThatIsGoneAndSkipOneWhosePlatformIsOff() {
			var gone = new CoachDeviceToken(UUID.randomUUID(), coachId, DeviceToken.IOS, IOS_TOKEN, Instant.now());
			var android = new CoachDeviceToken(UUID.randomUUID(), coachId, DeviceToken.ANDROID, ANDROID_TOKEN, Instant.now());
			when(devices.findAll()).thenReturn(List.of(gone, android));
			when(apns.enabled()).thenReturn(true);
			when(apns.send(eq(IOS_TOKEN), anyString(), anyString(), anyString())).thenReturn(PushGateway.Result.GONE);
			when(fcm.enabled()).thenReturn(false);
			when(webGateway.enabled()).thenReturn(false);

			int sent = service.sendToAll("t", "b", "/yonetim");

			assertThat(sent).isZero();
			verify(devices).delete(gone);
			verify(devices, never()).delete(android);
			verify(fcm, never()).send(anyString(), anyString(), anyString(), anyString());
		}

		@Test
		void shouldStillSendToBrowsers() {
			when(devices.findAll()).thenReturn(List.of());
			when(webGateway.enabled()).thenReturn(true);
			var browser = new CoachPushSubscription(UUID.randomUUID(), coachId, "https://push.example/1", "p256", "auth", Instant.now());
			when(subscriptions.findAll()).thenReturn(List.of(browser));
			when(webGateway.send("https://push.example/1", "p256", "auth", "t", "b", "/yonetim")).thenReturn(PushGateway.Result.SENT);

			assertThat(service.sendToAll("t", "b", "/yonetim")).isEqualTo(1);
		}
	}
}
