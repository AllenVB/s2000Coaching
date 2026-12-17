package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.ExerciseService;
import com.s2000coaching.web.dto.PublicExerciseResponse;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(PublicExerciseController.class)
class PublicExerciseControllerTest {

	@Autowired
	private MockMvcTester mvc;
	@MockitoBean
	private ExerciseService exerciseService;
	/** The coach interceptor is registered for every web test; unused here. */
	@MockitoBean
	private CoachAuthService coachAuthService;

	@Test
	void shouldListTheCatalogueWithoutASessionAndOnlyItsNamesAndGroups() {
		when(exerciseService.listPublic()).thenReturn(List.of(
				new PublicExerciseResponse(UUID.randomUUID(), "Bench Press", MuscleGroup.values()[0])));

		var result = mvc.get().uri("/api/public/exercises");

		assertThat(result).hasStatusOk();
		assertThat(result).bodyJson().extractingPath("$[0].name").isEqualTo("Bench Press");
		assertThat(result).bodyJson().doesNotHavePath("$[0].note");
		assertThat(result).bodyJson().doesNotHavePath("$[0].videoUrl");
	}
}
