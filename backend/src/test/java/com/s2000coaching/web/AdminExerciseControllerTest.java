package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.domain.MuscleSource;
import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.ExerciseService;
import com.s2000coaching.web.dto.MuscleShareEntry;
import com.s2000coaching.web.dto.MuscleSuggestionResponse;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(AdminExerciseController.class)
class AdminExerciseControllerTest {

	private static final String COACH = "Bearer coach-token";

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private ExerciseService exerciseService;
	/** The /api/admin/** interceptor resolves the coach session through this. */
	@MockitoBean
	private CoachAuthService coachAuthService;

	@BeforeEach
	void stubCoachSession() {
		doThrow(new UnauthorizedException("Oturum yok.")).when(coachAuthService).requireCoach(any());
		doReturn(null).when(coachAuthService).requireCoach(COACH);
	}

	@Test
	void shouldSuggestTheSplitForAName() {
		when(exerciseService.suggestMuscles("Chest Press", MuscleGroup.GOGUS)).thenReturn(new MuscleSuggestionResponse(
				List.of(new MuscleShareEntry(Muscle.GOGUS, 60), new MuscleShareEntry(Muscle.ON_OMUZ, 20),
						new MuscleShareEntry(Muscle.TRICEPS, 20)),
				MuscleSource.NAME));

		assertThat(mvc.get().uri("/api/admin/exercises/muscle-suggestion")
				.param("name", "Chest Press")
				.param("group", "GOGUS")
				.header(HttpHeaders.AUTHORIZATION, COACH))
				.hasStatusOk()
				.bodyJson()
				.hasPathSatisfying("$.source", value -> value.assertThat().isEqualTo("NAME"))
				.hasPathSatisfying("$.muscleShares[0].muscle", value -> value.assertThat().isEqualTo("GOGUS"))
				.hasPathSatisfying("$.muscleShares[0].share", value -> value.assertThat().isEqualTo(60));
	}

	@Test
	void shouldRefuseTheSuggestionWithoutACoachSession() {
		assertThat(mvc.get().uri("/api/admin/exercises/muscle-suggestion?name=Squat"))
				.hasStatus(HttpStatus.UNAUTHORIZED);
		verify(exerciseService, never()).suggestMuscles(any(), any());
	}

	@Test
	void shouldRefuseAShareBelowFiveBeforeTheService() {
		assertThat(mvc.post().uri("/api/admin/exercises")
				.header(HttpHeaders.AUTHORIZATION, COACH)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"name":"Bench","muscleGroup":"GOGUS","muscleShares":[{"muscle":"GOGUS","share":100},{"muscle":"TRICEPS","share":0}]}
						"""))
				.hasStatus(HttpStatus.BAD_REQUEST);
		verify(exerciseService, never()).create(any());
	}
}
