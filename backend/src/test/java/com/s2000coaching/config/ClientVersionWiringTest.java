package com.s2000coaching.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MemberService;
import com.s2000coaching.web.MemberController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** The interceptor is only worth anything if {@link WebConfig} actually puts it in front of the API. */
@WebMvcTest(MemberController.class)
@Import(WebConfig.class)
@TestPropertySource(properties = { "app.cors.allowed-origins=http://localhost:7000", "app.client.min-version=5" })
class ClientVersionWiringTest {

	@Autowired
	private MockMvcTester mvc;

	@MockitoBean
	private CoachAuthService coachAuthService;

	@MockitoBean
	private MemberAuthService memberAuthService;

	@MockitoBean
	private MemberService memberService;

	@Test
	void shouldAnswer426ToAnOldBuildOnAnApiRoute() {
		assertThat(mvc.get().uri("/api/member/me").header(ClientVersionInterceptor.HEADER, "4").exchange())
				.hasStatus(426);
	}

	@Test
	void shouldLetThePreflightOfAnOldBuildThrough() {
		assertThat(mvc.options().uri("/api/member/me")
				.header("Origin", "http://localhost:7000")
				.header("Access-Control-Request-Method", "GET")
				.header(ClientVersionInterceptor.HEADER, "4")
				.exchange()).hasStatus(200);
	}
}
