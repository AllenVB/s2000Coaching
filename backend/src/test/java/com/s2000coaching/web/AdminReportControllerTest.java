package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.WeeklyReportService;
import com.s2000coaching.web.dto.WeeklyReportResponse;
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

@WebMvcTest(AdminReportController.class)
class AdminReportControllerTest {

	private static final String COACH = "Bearer coach-token";
	private static final LocalDate MONDAY = LocalDate.of(2026, 11, 30);

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private WeeklyReportService weeklyReportService;

	@MockitoBean
	private MemberAuthService memberAuthService;

	/** The /api/admin/** interceptor resolves the coach session through this. */
	@MockitoBean
	private CoachAuthService coachAuthService;

	@BeforeEach
	void stubCoachSession() {
		doThrow(new UnauthorizedException("Oturum yok.")).when(coachAuthService).requireCoach(any());
		doReturn(null).when(coachAuthService).requireCoach(COACH);
	}

	private static WeeklyReportResponse report() {
		var row = new WeeklyReportResponse.Row(UUID.randomUUID(), "Ahmet Çelik", 3, 4, true, new BigDecimal("82.2"),
				new BigDecimal("-0.8"), 1, MONDAY.plusDays(5));
		return new WeeklyReportResponse(MONDAY, MONDAY.plusDays(6), new WeeklyReportResponse.Totals(1, 3, 1, 1, 0),
				List.of(row));
	}

	@Test
	void shouldAnswerTheLastFinishedWeekWhenNoneIsAsked() {
		when(weeklyReportService.forWeek(null)).thenReturn(report());

		assertThat(mvc.get().uri("/api/admin/reports/weekly").header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatusOk()
				.bodyJson()
				.hasPathSatisfying("$.weekStart", value -> value.assertThat().isEqualTo("2026-11-30"))
				.hasPathSatisfying("$.totals.workouts", value -> value.assertThat().isEqualTo(3))
				.hasPathSatisfying("$.rows[0].fullName", value -> value.assertThat().isEqualTo("Ahmet Çelik"))
				.hasPathSatisfying("$.rows[0].plannedDays", value -> value.assertThat().isEqualTo(4))
				.hasPathSatisfying("$.rows[0].weightChangeKg", value -> value.assertThat().isEqualTo(-0.8))
				.hasPathSatisfying("$.rows[0].checkInSent", value -> value.assertThat().isEqualTo(true));
	}

	@Test
	void shouldPassTheAskedWeek() {
		when(weeklyReportService.forWeek(LocalDate.of(2026, 12, 3))).thenReturn(report());

		assertThat(mvc.get().uri("/api/admin/reports/weekly?week=2026-12-03").header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatusOk();
		verify(weeklyReportService).forWeek(LocalDate.of(2026, 12, 3));
	}

	@Test
	void shouldRefuseAFutureWeek() {
		when(weeklyReportService.forWeek(LocalDate.of(2099, 1, 5)))
				.thenThrow(new BadRequestException("Gelecek bir haftanın raporu olmaz."));

		assertThat(mvc.get().uri("/api/admin/reports/weekly?week=2099-01-05").header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatus(HttpStatus.BAD_REQUEST);
	}

	@Test
	void shouldRefuseWithoutACoachSession() {
		assertThat(mvc.get().uri("/api/admin/reports/weekly")).hasStatus(HttpStatus.UNAUTHORIZED);
		verify(weeklyReportService, never()).forWeek(any());
	}
}
