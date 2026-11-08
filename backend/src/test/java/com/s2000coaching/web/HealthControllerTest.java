package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

import com.s2000coaching.config.WebConfig;
import com.s2000coaching.service.CoachAuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(HealthController.class)
@Import(WebConfig.class)
@TestPropertySource(properties = "app.cors.allowed-origins=http://localhost:7000")
class HealthControllerTest {

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private JdbcTemplate jdbc;

	@MockitoBean
	private CoachAuthService coachAuthService;

	@Test
	void shouldAnswer200WhenTheDatabaseAnswers() {
		when(jdbc.queryForObject(anyString(), any(Class.class))).thenReturn(1);

		assertThat(mvc.get().uri("/api/health").exchange()).hasStatusOk().bodyJson().extractingPath("$.status")
				.isEqualTo("UP");
	}

	@Test
	void shouldAnswer503WhenTheDatabaseIsGone() {
		when(jdbc.queryForObject(anyString(), any(Class.class)))
				.thenThrow(new DataAccessResourceFailureException("connection refused"));

		assertThat(mvc.get().uri("/api/health").exchange()).hasStatus(503).bodyJson().extractingPath("$.status")
				.isEqualTo("DOWN");
	}
}
