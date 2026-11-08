package com.s2000coaching.analytics;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.service.MemberDataEraser;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class AcquisitionServiceTest {

	private AcquisitionRepository repository;
	private GeoLocator geo;
	private AcquisitionService service;

	@BeforeEach
	void setUp() {
		repository = mock(AcquisitionRepository.class);
		geo = mock(GeoLocator.class);
		when(geo.locate("88.230.1.1")).thenReturn(new Geo("TR", "Ankara", "Ankara"));
		service = new AcquisitionService(repository, mock(MemberRepository.class), geo,
				Clock.fixed(Instant.parse("2026-11-08T12:00:00Z"), ZoneOffset.UTC));
	}

	@Test
	void shouldRecordWhereALeadCameFromAndRoughlyWhere() {
		UUID lead = UUID.randomUUID();

		service.recordLead(lead, new Source("instagram.com", "instagram", null, "kasim", "/"), "88.230.1.1");

		ArgumentCaptor<Acquisition> saved = ArgumentCaptor.forClass(Acquisition.class);
		verify(repository).save(saved.capture());
		assertThat(saved.getValue().getSubjectId()).isEqualTo(lead);
	}

	@Test
	void shouldNeverFailASignUpBecauseTheSourceCouldNotBeSaved() {
		when(repository.save(any())).thenThrow(new IllegalStateException("db down"));

		assertThatCode(() -> service.recordLead(UUID.randomUUID(), Source.NONE, "88.230.1.1")).doesNotThrowAnyException();
	}

	@Test
	void shouldGoWithTheMemberWhenTheMemberIsDeleted() {
		UUID member = UUID.randomUUID();

		assertThat(service).isInstanceOf(MemberDataEraser.class);
		((MemberDataEraser) service).eraseAllOf(member);

		verify(repository).deleteBySubject(member);
	}

	@Test
	void shouldGoWithTheLeadWhenTheLeadIsDeleted() {
		UUID lead = UUID.randomUUID();

		service.forget(lead);

		verify(repository).deleteBySubject(lead);
	}
}
