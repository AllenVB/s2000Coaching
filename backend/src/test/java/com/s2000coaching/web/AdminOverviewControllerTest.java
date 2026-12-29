package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.CoachOverviewService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.MemberOverviewResponse;
import com.s2000coaching.web.dto.StrengthReportResponse;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(AdminOverviewController.class)
class AdminOverviewControllerTest {

	private static final String COACH = "Bearer coach-token";
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 29);

	@Autowired
	private MockMvcTester mvc;
	@MockitoBean
	private CoachOverviewService service;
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
	void shouldGiveTheOverviewToTheCoach() {
		when(service.members()).thenReturn(List.of(new MemberOverviewResponse(UUID.randomUUID(), TODAY, null, true, false)));

		var response = mvc.get().uri("/api/admin/member-overview").header(HttpHeaders.AUTHORIZATION, COACH).exchange();

		assertThat(response).hasStatusOk().bodyJson().extractingPath("$[0].lastWorkoutOn").isEqualTo("2026-12-29");
	}

	@Test
	void shouldCompareFourWeeksUnlessAskedOtherwise() {
		var lift = new StrengthReportResponse.Lift(UUID.randomUUID(), "Squat", null, new BigDecimal("120.0"), TODAY);
		var row = new StrengthReportResponse.Row(UUID.randomUUID(), "Ahmet Çelik", List.of(lift));
		when(service.strength(28)).thenReturn(
				new StrengthReportResponse(28, TODAY.minusDays(55), TODAY.minusDays(27), TODAY, List.of(row)));

		var response = mvc.get().uri("/api/admin/reports/strength").header(HttpHeaders.AUTHORIZATION, COACH).exchange();

		assertThat(response).hasStatusOk().bodyJson().extractingPath("$.members[0].lifts[0].recentKg").isEqualTo(120.0);
	}

	@Test
	void shouldRefuseWithoutACoachSession() {
		assertThat(mvc.get().uri("/api/admin/member-overview")).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(mvc.get().uri("/api/admin/reports/strength")).hasStatus(HttpStatus.UNAUTHORIZED);
		verifyNoInteractions(service);
	}
}
