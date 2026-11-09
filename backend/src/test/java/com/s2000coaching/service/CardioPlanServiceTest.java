package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.CardioPlan;
import com.s2000coaching.domain.CardioSession;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.CardioPlanRepository;
import com.s2000coaching.web.dto.CardioPlanDtos;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CardioPlanServiceTest {

	private CardioPlanRepository repository;
	private MemberService members;
	private CardioPlanService service;
	private Member member;
	private CardioPlan template;

	@BeforeEach
	void setUp() {
		repository = mock(CardioPlanRepository.class);
		members = mock(MemberService.class);
		service = new CardioPlanService(repository, members);
		member = new Member(UUID.randomUUID(), "uye@example.com", "Ayşe Yılmaz", "+905551112233", 168,
				new BigDecimal("62.0"), "Yok", MemberStatus.ACTIVE, Instant.now());
		when(members.requireMember(member.getId())).thenReturn(member);
		when(repository.save(any())).thenAnswer((invocation) -> invocation.getArgument(0));
		template = new CardioPlan(UUID.randomUUID(), null, "LISS", "Konuşabileceğin tempo", false, Instant.now());
		template.getSessions().add(new CardioSession(UUID.randomUUID(), template, 1, "Pazartesi", "Yürüyüş", 30, "HAFIF",
				null, null));
		template.getSessions().add(new CardioSession(UUID.randomUUID(), template, 2, "Perşembe", "Bisiklet", 20,
				"YUKSEK", "30/90 × 8", null));
		when(repository.findById(template.getId())).thenReturn(Optional.of(template));
	}

	@Test
	void shouldCopyATemplateOntoAMemberAsTheActivePlanWithItsOwnRows() {
		CardioPlanDtos.Plan plan = service.createForMember(member.getId(), "Kasım", template.getId());

		assertThat(plan.active()).isTrue();
		assertThat(plan.template()).isFalse();
		assertThat(plan.note()).isEqualTo("Konuşabileceğin tempo");
		assertThat(plan.sessions()).extracting(CardioPlanDtos.Session::activity).containsExactly("Yürüyüş", "Bisiklet");
		assertThat(plan.sessions().get(0).id()).isNotEqualTo(template.getSessions().get(0).getId());
		verify(repository).deactivateOthers(member.getId(), plan.id());
	}

	@Test
	void shouldRefuseToCopyAMembersPlanAsIfItWereATemplate() {
		CardioPlan someonesPlan = new CardioPlan(UUID.randomUUID(), member, "Kişisel", null, true, Instant.now());
		when(repository.findById(someonesPlan.getId())).thenReturn(Optional.of(someonesPlan));

		assertThatThrownBy(() -> service.createForMember(member.getId(), "Kopya", someonesPlan.getId()))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldSaveThePlanWholeInTheOrderGiven() {
		CardioPlanDtos.Plan saved = service.update(template.getId(), new CardioPlanDtos.UpsertPlan("LISS 2", " ",
				List.of(new CardioPlanDtos.Session(null, "Cuma", "Koşu", 25, "ORTA", "", null),
						new CardioPlanDtos.Session(null, null, " Yürüyüş ", null, null, null, "rahat"))));

		assertThat(saved.name()).isEqualTo("LISS 2");
		assertThat(saved.note()).isNull();
		assertThat(saved.sessions()).extracting(CardioPlanDtos.Session::activity).containsExactly("Koşu", "Yürüyüş");
		assertThat(saved.sessions().get(0).target()).isNull();
		assertThat(template.getSessions()).extracting(CardioSession::getDisplayOrder).containsExactly(1, 2);
	}

	@Test
	void shouldNotActivateATemplate() {
		assertThatThrownBy(() -> service.activate(template.getId())).isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldGiveEachListedMemberACopyButNotTheOwnerOfTheSource() {
		CardioPlan own = new CardioPlan(UUID.randomUUID(), member, "Kişisel", null, true, Instant.now());
		when(repository.findById(own.getId())).thenReturn(Optional.of(own));

		assertThat(service.assignCopies(own.getId(), List.of(member.getId()))).isZero();
		verify(repository, never()).deactivateOthers(any(), any());
		assertThat(service.assignCopies(template.getId(), List.of(member.getId(), member.getId()))).isEqualTo(1);
	}

	@Test
	void shouldGoWithTheMember() {
		CardioPlan own = new CardioPlan(UUID.randomUUID(), member, "Kişisel", null, true, Instant.now());
		when(repository.findAllByMemberId(member.getId())).thenReturn(List.of(own));

		service.eraseAllOf(member.getId());

		verify(repository).deleteAll(List.of(own));
	}
}
