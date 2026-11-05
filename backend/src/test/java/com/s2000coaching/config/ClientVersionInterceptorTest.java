package com.s2000coaching.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class ClientVersionInterceptorTest {

	private boolean passes(int minVersion, String method, String header, MockHttpServletResponse response)
			throws Exception {
		MockHttpServletRequest request = new MockHttpServletRequest(method, "/api/member/me");
		if (header != null) {
			request.addHeader(ClientVersionInterceptor.HEADER, header);
		}
		return new ClientVersionInterceptor(minVersion).preHandle(request, response, new Object());
	}

	@Test
	void shouldTurnAwayABuildBelowTheMinimumWithA426AndTheUsualMessageShape() throws Exception {
		MockHttpServletResponse response = new MockHttpServletResponse();

		assertThat(passes(5, "GET", "4", response)).isFalse();

		assertThat(response.getStatus()).isEqualTo(426);
		assertThat(response.getContentAsString(java.nio.charset.StandardCharsets.UTF_8))
				.startsWith("{\"messages\":[").contains("güncelle");
	}

	@Test
	void shouldServeABuildAtOrAboveTheMinimum() throws Exception {
		assertThat(passes(5, "GET", "5", new MockHttpServletResponse())).isTrue();
		assertThat(passes(5, "GET", "12", new MockHttpServletResponse())).isTrue();
	}

	@Test
	void shouldNeverTurnAwayTheWebsiteWhichSendsNoVersion() throws Exception {
		assertThat(passes(5, "GET", null, new MockHttpServletResponse())).isTrue();
	}

	@Test
	void shouldIgnoreAHeaderThatIsNotANumber() throws Exception {
		assertThat(passes(5, "GET", "abc", new MockHttpServletResponse())).isTrue();
	}

	@Test
	void shouldLetThePreflightThrough() throws Exception {
		assertThat(passes(5, "OPTIONS", "1", new MockHttpServletResponse())).isTrue();
	}

	@Test
	void shouldDoNothingWithTheDefaultMinimumOfZero() throws Exception {
		assertThat(passes(0, "GET", "1", new MockHttpServletResponse())).isTrue();
	}
}
