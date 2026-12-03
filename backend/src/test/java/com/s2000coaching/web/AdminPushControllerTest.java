package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.CoachAccount;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.CoachPushService;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(AdminPushController.class)
class AdminPushControllerTest {

	private static final String BEARER = "Bearer coach-token";
	private static final String IOS_TOKEN = "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90";

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private CoachPushService pushService;

	/** The /api/admin/** interceptor and the controller resolve the coach session through this. */
	@MockitoBean
	private CoachAuthService coachAuthService;

	private final CoachAccount coach = new CoachAccount(UUID.randomUUID(), "koc@example.com", "hash", "Koç", Instant.now());

	@BeforeEach
	void stubCoachSession() {
		doThrow(new UnauthorizedException("Oturum yok.")).when(coachAuthService).requireCoach(any());
		doReturn(coach).when(coachAuthService).requireCoach(BEARER);
	}

	@Test
	void shouldSayWhichPhonesCanBeReached() {
		when(pushService.publicKey()).thenReturn("");
		when(pushService.nativeEnabled()).thenReturn(true);
		when(pushService.androidEnabled()).thenReturn(false);

		var response = assertThat(mvc.get().uri("/api/admin/push/config").header(HttpHeaders.AUTHORIZATION, BEARER));
		response.hasStatus(HttpStatus.OK);
		response.bodyJson().extractingPath("$.nativeEnabled").isEqualTo(true);
		response.bodyJson().extractingPath("$.androidEnabled").isEqualTo(false);
	}

	@Test
	void shouldRegisterThePhoneForTheSignedInCoach() {
		assertThat(mvc.post().uri("/api/admin/push/devices")
				.header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"" + IOS_TOKEN + "\",\"platform\":\"IOS\"}"))
				.hasStatus(HttpStatus.NO_CONTENT);

		verify(pushService).registerDevice(coach.getId(), IOS_TOKEN, "IOS");
	}

	@Test
	void shouldAnswer400WhenThePhoneCannotBeRegistered() {
		doThrow(new BadRequestException("Bildirimler şu an kapalı.")).when(pushService).registerDevice(any(), anyString(), anyString());

		assertThat(mvc.post().uri("/api/admin/push/devices")
				.header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"" + IOS_TOKEN + "\",\"platform\":\"IOS\"}"))
				.hasStatus(HttpStatus.BAD_REQUEST);
	}

	@Test
	void shouldRefuseAnEmptyTokenAndAMissingSession() {
		assertThat(mvc.post().uri("/api/admin/push/devices")
				.header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"\"}"))
				.hasStatus(HttpStatus.BAD_REQUEST);
		assertThat(mvc.post().uri("/api/admin/push/devices")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"" + IOS_TOKEN + "\"}"))
				.hasStatus(HttpStatus.UNAUTHORIZED);
		verify(pushService, never()).registerDevice(any(), anyString(), any());
	}

	@Test
	void shouldForgetThePhoneOnSignOut() {
		assertThat(mvc.delete().uri("/api/admin/push/devices")
				.header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"token\":\"" + IOS_TOKEN + "\"}"))
				.hasStatus(HttpStatus.NO_CONTENT);

		verify(pushService).unregisterDevice(coach.getId(), IOS_TOKEN);
	}
}
