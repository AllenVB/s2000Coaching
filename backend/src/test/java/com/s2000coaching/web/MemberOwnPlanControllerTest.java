package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.ExerciseService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.TrainingPlanService;
import com.s2000coaching.service.WorkoutLogService;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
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

@WebMvcTest(MemberOwnPlanController.class)
class MemberOwnPlanControllerTest {

	private static final String BEARER = "Bearer token-123";
	private static final String COACH = "Bearer coach-token";

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private TrainingPlanService trainingPlanService;
	@MockitoBean
	private WorkoutLogService workoutLogService;
	@MockitoBean
	private ExerciseService exerciseService;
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

	private static TrainingPlanResponse plan(String name) {
		return new TrainingPlanResponse(UUID.randomUUID(), name, null, false, false, Instant.now(), List.of());
	}

	@Test
	void shouldListTheMembersOwnProgrammes() {
		Member member = member();
		when(memberAuthService.requireMember(BEARER)).thenReturn(member);
		when(workoutLogService.listOwnPlans(member.getId())).thenReturn(List.of(plan("Benim programım")));

		assertThat(mvc.get().uri("/api/member/own-training-plans").header(HttpHeaders.AUTHORIZATION, BEARER))
				.hasStatusOk()
				.bodyJson()
				.hasPathSatisfying("$[0].name", value -> value.assertThat().isEqualTo("Benim programım"));
	}

	@Test
	void shouldCreateAnOwnProgramme() {
		Member member = member();
		when(memberAuthService.requireMember(BEARER)).thenReturn(member);
		when(trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Yeni", null))).thenReturn(plan("Yeni"));

		assertThat(mvc.post().uri("/api/member/own-training-plans").header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Yeni\"}"))
				.hasStatus(HttpStatus.CREATED);
	}

	@Test
	void shouldRefuseABlankName() {
		when(memberAuthService.requireMember(BEARER)).thenReturn(member());

		assertThat(mvc.post().uri("/api/member/own-training-plans").header(HttpHeaders.AUTHORIZATION, BEARER)
				.contentType(MediaType.APPLICATION_JSON).content("{\"name\":\" \"}"))
				.hasStatus(HttpStatus.BAD_REQUEST);
	}

	@Test
	void shouldRefuseWithoutAMemberSession() {
		when(memberAuthService.requireMember(null)).thenThrow(new UnauthorizedException("Giriş gerekli."));

		assertThat(mvc.get().uri("/api/member/own-training-plans")).hasStatus(HttpStatus.UNAUTHORIZED);
		assertThat(mvc.get().uri("/api/member/exercises")).hasStatus(HttpStatus.UNAUTHORIZED);
		verify(workoutLogService, never()).listOwnPlans(any());
	}

	@Test
	void shouldShowTheCatalogueToAMember() {
		when(memberAuthService.requireMember(BEARER)).thenReturn(member());
		when(exerciseService.list()).thenReturn(List.of());

		assertThat(mvc.get().uri("/api/member/exercises").header(HttpHeaders.AUTHORIZATION, BEARER)).hasStatusOk();
	}

	@Test
	void shouldLetTheCoachReadAStudentsOwnProgrammes() {
		UUID memberId = UUID.randomUUID();
		when(trainingPlanService.listOwnPlansAsCoach(memberId)).thenReturn(List.of(plan("Öğrencinin")));

		assertThat(mvc.get().uri("/api/admin/members/{id}/own-training-plans", memberId)
				.header(HttpHeaders.AUTHORIZATION, COACH)).hasStatusOk();
		assertThat(mvc.get().uri("/api/admin/members/{id}/own-training-plans", memberId))
				.hasStatus(HttpStatus.UNAUTHORIZED);
	}
}
