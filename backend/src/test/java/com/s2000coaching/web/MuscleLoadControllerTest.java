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
import java.math.BigDecimal;
import java.time.Instant;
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
				List.of(new MuscleLoadResponse.MuscleSets(Muscle.GOGUS, 9.5)));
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
}
