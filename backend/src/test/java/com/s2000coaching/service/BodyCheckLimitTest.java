package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.repository.MeasurementRepository;
import com.s2000coaching.repository.MonthlyRecordRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class BodyCheckLimitTest {

	private static final UUID MEMBER = UUID.randomUUID();

	@Mock
	private MeasurementRepository measurements;
	@Mock
	private MonthlyRecordRepository tables;

	private BodyCheckLimit limit;

	@BeforeEach
	void setUp() {
		limit = new BodyCheckLimit(measurements, tables);
	}

	private static LocalDate october(int day) {
		return LocalDate.of(2026, 10, day);
	}

	private void weighedOn(Integer... days) {
		when(measurements.findDaysBetween(MEMBER, october(1), october(31))).thenReturn(List.of(days).stream().map(BodyCheckLimitTest::october).toList());
	}

	private void measuredOn(Integer... days) {
		when(tables.findDaysBetween(MEMBER, october(1), october(31))).thenReturn(List.of(days).stream().map(BodyCheckLimitTest::october).toList());
	}

	@Test
	void shouldAllowAThirdCheckAndRefuseAFourth() {
		weighedOn(1);
		measuredOn(15);
		assertThatCode(() -> limit.requireRoom(MEMBER, october(29))).doesNotThrowAnyException();

		weighedOn(1, 15);
		measuredOn(29);
		assertThatThrownBy(() -> limit.requireRoom(MEMBER, october(30)))
				.isInstanceOf(ConflictException.class)
				.hasMessageContaining("10/2026")
				.hasMessageContaining("en fazla 3")
				.hasMessageContaining("2 haftada bir");
	}

	@Test
	void shouldCountAWeightAndATableOfTheSameDayAsOneCheck() {
		weighedOn(1, 15);
		measuredOn(1, 15);

		assertThatCode(() -> limit.requireRoom(MEMBER, october(29))).doesNotThrowAnyException();
	}

	@Test
	void shouldAlwaysAllowADayThatIsAlreadyACheck() {
		weighedOn(1, 15, 29);
		measuredOn();

		assertThatCode(() -> limit.requireRoom(MEMBER, october(15))).doesNotThrowAnyException();
	}
}
