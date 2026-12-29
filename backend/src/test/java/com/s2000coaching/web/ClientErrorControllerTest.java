package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.ClientErrorService;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.ReportClientErrorRequest;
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

@WebMvcTest(ClientErrorController.class)
class ClientErrorControllerTest {

	private static final String COACH = "Bearer coach-token";

	@Autowired
	private MockMvcTester mvc;
	@MockitoBean
	private ClientErrorService service;
	@MockitoBean
	private MemberAuthService memberAuthService;
	@MockitoBean
	private CoachAuthService coachAuthService;

	@BeforeEach
	void stubCoachSession() {
		doThrow(new UnauthorizedException("Oturum yok.")).when(coachAuthService).requireCoach(any());
		doReturn(null).when(coachAuthService).requireCoach(COACH);
	}

	@Test
	void shouldTakeAReportWithoutALoginAndGoByTheAddressOurProxySaw() {
		var response = mvc.post().uri("/api/client-errors").contentType(MediaType.APPLICATION_JSON)
				.header("X-Forwarded-For", "made-up, 9.9.9.9")
				.content("{\"message\":\"x\",\"platform\":\"ios\",\"fatal\":true}").exchange();

		assertThat(response).hasStatus(HttpStatus.NO_CONTENT);
		verify(service).report(new ReportClientErrorRequest("x", null, null, "ios", null, true), "9.9.9.9");
	}

	@Test
	void shouldRefuseAReportWithNothingInIt() {
		assertThat(mvc.post().uri("/api/client-errors").contentType(MediaType.APPLICATION_JSON)
				.content("{\"message\":\" \",\"platform\":\"ios\"}")).hasStatus(HttpStatus.BAD_REQUEST);
		verifyNoInteractions(service);
	}

	@Test
	void shouldShowAndDeleteThemForTheCoachOnly() {
		UUID id = UUID.randomUUID();
		assertThat(mvc.get().uri("/api/admin/client-errors")).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(mvc.delete().uri("/api/admin/client-errors/{id}", id)).hasStatus(HttpStatus.UNAUTHORIZED);
		verifyNoInteractions(service);

		assertThat(mvc.get().uri("/api/admin/client-errors").header(HttpHeaders.AUTHORIZATION, COACH)).hasStatusOk();
		assertThat(mvc.delete().uri("/api/admin/client-errors/{id}", id).header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatus(HttpStatus.NO_CONTENT);
		verify(service).delete(eq(id));
	}
}
