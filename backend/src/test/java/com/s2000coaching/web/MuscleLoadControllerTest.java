package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MuscleLoadService;
import com.s2000coaching.web.dto.MuscleLoadResponse;
import com.s2000coaching.web.dto.MuscleWeeksResponse;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(MuscleLoadController.class)
class MuscleLoadControllerTest {

	private static final String BEARER = "Bearer token-123";
	private static final String COACH = "Bearer coach-token";

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private MuscleLoadService muscleLoadService;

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

	private static Member member() {
		return new Member(UUID.randomUUID(), "sporcu@example.com", "Ahmet Yılmaz", "+905551112233", 182,
				new BigDecimal("84.50"), "5 yıl fitness", MemberStatus.ACTIVE, Instant.now());
	}

	private static MuscleLoadResponse response(int days) {
		LocalDate today = LocalDate.of(2026, 12, 4);
		return new MuscleLoadResponse(days, today.minusDays(days - 1L), today, 3,
				List.of(new MuscleLoadResponse.MuscleSets(Muscle.GOGUS, 9.5, today.minusDays(1),
						List.of(new MuscleLoadResponse.ExerciseContribution(UUID.randomUUID(), "Bench Press", 8, 60, 8.0)))));
	}

	@Test
	void shouldAnswerTheMembersOwnMapForTheAskedDays() {
		Member member = member();
		when(memberAuthService.requireMember(BEARER)).thenReturn(member);
		when(muscleLoadService.forMember(member.getId(), 30)).thenReturn(response(30));

		assertThat(mvc.get().uri("/api/member/muscle-load?days=30").header(HttpHeaders.AUTHORIZATION, BEARER))
				.hasStatusOk()
				.bodyJson()
				.hasPathSatisfying("$.muscles[0].muscle", value -> value.assertThat().isEqualTo("GOGUS"))
				.hasPathSatisfying("$.muscles[0].sets", value -> value.assertThat().isEqualTo(9.5))
				.hasPathSatisfying("$.muscles[0].lastTrained", value -> value.assertThat().isEqualTo("2026-12-03"))
				.hasPathSatisfying("$.muscles[0].exercises[0].name", value -> value.assertThat().isEqualTo("Bench Press"))
				.hasPathSatisfying("$.muscles[0].exercises[0].share", value -> value.assertThat().isEqualTo(60))
				.hasPathSatisfying("$.workouts", value -> value.assertThat().isEqualTo(3));
	}

	@Test
	void shouldUseSevenDaysWhenNoneIsAsked() {
		Member member = member();
		when(memberAuthService.requireMember(BEARER)).thenReturn(member);
		when(muscleLoadService.forMember(member.getId(), 7)).thenReturn(response(7));

		assertThat(mvc.get().uri("/api/member/muscle-load").header(HttpHeaders.AUTHORIZATION, BEARER)).hasStatusOk();
		verify(muscleLoadService).forMember(eq(member.getId()), eq(7));
	}

	@Test
	void shouldRefuseWithoutAMemberSession() {
		when(memberAuthService.requireMember(null)).thenThrow(new UnauthorizedException("Giriş gerekli."));

		assertThat(mvc.get().uri("/api/member/muscle-load")).hasStatus(HttpStatus.UNAUTHORIZED);
		verify(muscleLoadService, never()).forMember(any(), anyInt());
	}

	@Test
	void shouldAnswerTheCoachForAStudent() {
		UUID memberId = UUID.randomUUID();
		when(muscleLoadService.forStudent(memberId, 7)).thenReturn(response(7));

		assertThat(mvc.get().uri("/api/admin/members/{id}/muscle-load", memberId).header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatusOk();
	}

	@Test
	void shouldRefuseTheStudentsMapWithoutACoachSession() {
		assertThat(mvc.get().uri("/api/admin/members/{id}/muscle-load", UUID.randomUUID()))
				.hasStatus(HttpStatus.UNAUTHORIZED);
		verify(muscleLoadService, never()).forStudent(any(), anyInt());
	}

	private static MuscleWeeksResponse weeks() {
		LocalDate monday = LocalDate.of(2026, 11, 30);
		return new MuscleWeeksResponse(List.of(new MuscleWeeksResponse.Week(monday, monday.plusDays(6), 2,
				Map.of(Muscle.KANAT, 12.5))));
	}

	@Test
	void shouldAnswerTheMembersWeeksForTheAskedCount() {
		Member member = member();
		when(memberAuthService.requireMember(BEARER)).thenReturn(member);
		when(muscleLoadService.weeksForMember(member.getId(), 8)).thenReturn(weeks());

		assertThat(mvc.get().uri("/api/member/muscle-load/weekly").header(HttpHeaders.AUTHORIZATION, BEARER))
				.hasStatusOk()
				.bodyJson()
				.hasPathSatisfying("$.weeks[0].from", value -> value.assertThat().isEqualTo("2026-11-30"))
				.hasPathSatisfying("$.weeks[0].workouts", value -> value.assertThat().isEqualTo(2))
				.hasPathSatisfying("$.weeks[0].sets.KANAT", value -> value.assertThat().isEqualTo(12.5));
	}

	@Test
	void shouldRefuseTheWeeksWithoutAMemberSession() {
		when(memberAuthService.requireMember(null)).thenThrow(new UnauthorizedException("Giriş gerekli."));

		assertThat(mvc.get().uri("/api/member/muscle-load/weekly")).hasStatus(HttpStatus.UNAUTHORIZED);
		verify(muscleLoadService, never()).weeksForMember(any(), anyInt());
	}

	@Test
	void shouldAnswerTheCoachAStudentsWeeks() {
		UUID memberId = UUID.randomUUID();
		when(muscleLoadService.weeksForStudent(memberId, 12)).thenReturn(weeks());

		assertThat(mvc.get().uri("/api/admin/members/{id}/muscle-load/weekly?weeks=12", memberId)
				.header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatusOk();
		assertThat(mvc.get().uri("/api/admin/members/{id}/muscle-load/weekly", memberId))
				.hasStatus(HttpStatus.UNAUTHORIZED);
	}
}
