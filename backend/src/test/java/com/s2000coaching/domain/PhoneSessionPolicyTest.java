package com.s2000coaching.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class PhoneSessionPolicyTest {

	private static final Instant OPENED = Instant.parse("2026-12-01T10:00:00Z");

	@Test
	void shouldMoveTheEndOnlyWhenItGainsADay() {
		Instant end = PhoneSessionPolicy.expiryFor(OPENED, OPENED);

		assertThat(PhoneSessionPolicy.renewed(OPENED, end, OPENED.plus(Duration.ofHours(23)))).isEqualTo(end);
		assertThat(PhoneSessionPolicy.renewed(OPENED, end, OPENED.plus(Duration.ofDays(1))))
				.isEqualTo(end.plus(Duration.ofDays(1)));
	}

	@Test
	void shouldNeverOutliveTheMaximumAge() {
		Instant last = OPENED.plus(PhoneSessionPolicy.MAX_AGE);

		assertThat(PhoneSessionPolicy.expiryFor(OPENED, last.minus(Duration.ofDays(2)))).isEqualTo(last);
		assertThat(PhoneSessionPolicy.renewed(OPENED, last, last.minus(Duration.ofDays(2)))).isEqualTo(last);
	}
}
