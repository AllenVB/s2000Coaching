package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class WeightAdjustTest {

	private static BigDecimal kg(String value) {
		return new BigDecimal(value);
	}

	@Test
	void shouldAddKilosAndRoundToTheNearestHalfKilo() {
		assertThat(PlanLayoutService.adjustWeight(kg("80"), kg("2.5"), null)).isEqualByComparingTo("82.5");
		assertThat(PlanLayoutService.adjustWeight(kg("22.5"), kg("-2.5"), null)).isEqualByComparingTo("20");
		assertThat(PlanLayoutService.adjustWeight(kg("10.2"), kg("1"), null)).isEqualByComparingTo("11");
	}

	@Test
	void shouldScaleByAPercentageAndRound() {
		assertThat(PlanLayoutService.adjustWeight(kg("80"), null, 5)).isEqualByComparingTo("84");
		assertThat(PlanLayoutService.adjustWeight(kg("82.5"), null, 3)).isEqualByComparingTo("85");
		assertThat(PlanLayoutService.adjustWeight(kg("60"), null, -10)).isEqualByComparingTo("54");
	}

	@Test
	void shouldNeverGoBelowZero() {
		assertThat(PlanLayoutService.adjustWeight(kg("2"), kg("-5"), null)).isEqualByComparingTo("0");
	}
}
