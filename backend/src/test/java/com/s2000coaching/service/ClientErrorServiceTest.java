package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.repository.ClientErrorRepository;
import com.s2000coaching.web.dto.ClientErrorResponse;
import com.s2000coaching.web.dto.ReportClientErrorRequest;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

/** Against the real schema, since a repeat is counted by the database itself. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class ClientErrorServiceTest {

	private static final Instant NOW = Instant.parse("2026-12-29T09:00:00Z");

	@Autowired
	private ClientErrorRepository repository;
	private ClientErrorService service;

	private ClientErrorService at(Instant now) {
		return new ClientErrorService(repository, Clock.fixed(now, ZoneId.of("Europe/Istanbul")));
	}

	@BeforeEach
	void startEmpty() {
		repository.deleteAllInBatch();
		service = at(NOW);
	}

	private static ReportClientErrorRequest error(String message, boolean fatal) {
		return new ReportClientErrorRequest(message, "at render (index.ios.bundle:1:1234567)\nat b\nat c", "uye/index",
				"ios", "2.0.0 (6)", fatal);
	}

	@Nested
	class Report {

		@Test
		void shouldCountARepeatInsteadOfAddingARow() {
			service.report(error("x is undefined", false), "1.1.1.1");
			at(NOW.plusSeconds(60)).report(error("x is undefined", true), "2.2.2.2");
			service.report(error("y is undefined", false), "1.1.1.1");

			assertThat(service.list()).hasSize(2).first().satisfies(newest -> {
				assertThat(newest.message()).isEqualTo("x is undefined");
				assertThat(newest.occurrences()).isEqualTo(2);
				assertThat(newest.fatal()).isTrue();
				assertThat(newest.firstSeenAt()).isEqualTo(NOW);
				assertThat(newest.lastSeenAt()).isEqualTo(NOW.plusSeconds(60));
			});
		}

		@Test
		void shouldNotKeepAnEmailOrAPhoneNumberButKeepThePlaceInTheBundle() {
			service.report(error("ayse.y@example.com, +90 532 123 45 67 bulunamadı\u0000", false), "1.1.1.1");

			assertThat(service.list()).singleElement().satisfies(kept -> {
				assertThat(kept.message()).isEqualTo("[e-posta], [numara] bulunamadı");
				assertThat(kept.stack()).contains("1:1234567");
			});
		}

		@Test
		void shouldCutWhatIsTooLong() {
			service.report(new ReportClientErrorRequest("m".repeat(5000), "s".repeat(20000), "e".repeat(300), "android", null,
					false), "1.1.1.1");

			assertThat(service.list()).singleElement().satisfies(kept -> {
				assertThat(kept.message()).hasSize(500);
				assertThat(kept.stack()).hasSize(4000);
				assertThat(kept.screen()).hasSize(120);
			});
		}

		@Test
		void shouldDropReportsPastTheLimitOfOneAddress() {
			for (int i = 0; i < ClientErrorService.MAX_PER_ADDRESS_AND_HOUR + 5; i++) {
				service.report(error("same", false), "1.1.1.1");
			}

			assertThat(service.list()).singleElement().extracting(ClientErrorResponse::occurrences)
					.isEqualTo(ClientErrorService.MAX_PER_ADDRESS_AND_HOUR);
		}

		@Test
		void shouldTakeNoNewErrorsOnceTheTableIsFullButStillCountKnownOnes() {
			for (int i = 0; i < ClientErrorService.MAX_DISTINCT; i++) {
				service.report(error("error " + i, false), "10.0.0." + i);
			}

			// A minute later, so the known one comes first in the list.
			at(NOW.plusSeconds(60)).report(error("one too many", false), "1.1.1.1");
			at(NOW.plusSeconds(60)).report(error("error 7", false), "1.1.1.1");

			assertThat(repository.count()).isEqualTo(ClientErrorService.MAX_DISTINCT);
			assertThat(service.list().getFirst()).satisfies(newest -> {
				assertThat(newest.message()).isEqualTo("error 7");
				assertThat(newest.occurrences()).isEqualTo(2);
			});
		}
	}

	@Test
	void shouldForgetErrorsNotSeenForNinetyDays() {
		at(NOW.minus(ClientErrorService.RETENTION).minusSeconds(60)).report(error("old", false), "1.1.1.1");
		service.report(error("new", false), "1.1.1.1");

		service.purge();

		assertThat(service.list()).extracting(ClientErrorResponse::message).containsExactly("new");
	}

	@Test
	void shouldDeleteOneTheCoachIsDoneWith() {
		service.report(error("x", false), "1.1.1.1");

		service.delete(service.list().getFirst().id());

		assertThat(service.list()).isEmpty();
	}
}
