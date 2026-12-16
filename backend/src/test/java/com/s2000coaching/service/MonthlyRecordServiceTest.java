package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.MonthlyRecord;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MonthlyRecordRepository;
import com.s2000coaching.web.dto.UpsertMonthlyRecordRequest;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MonthlyRecordServiceTest {

	@Mock
	private MonthlyRecordRepository recordRepository;
	@Mock
	private MemberService memberService;

	private MonthlyRecordService service;
	private Member member;

	@BeforeEach
	void setUp() {
		// The 28th of October 2026, Istanbul.
		Clock clock = Clock.fixed(Instant.parse("2026-10-28T09:00:00Z"), ZoneId.of("Europe/Istanbul"));
		service = new MonthlyRecordService(recordRepository, memberService, clock);
		member = new Member(UUID.randomUUID(), "uye@example.com", "Ahmet", "", 184, new BigDecimal("80"), "5 yıl",
				MemberStatus.ACTIVE, Instant.now());
		member.grantHealthDataConsent(Instant.now());
	}

	private static UpsertMonthlyRecordRequest table(String period, String weight, String waist) {
		return tableOn(period, null, weight, waist);
	}

	private static UpsertMonthlyRecordRequest tableOn(String period, LocalDate date, String weight, String waist) {
		return new UpsertMonthlyRecordRequest(period, date, new BigDecimal("184"), weight == null ? null : new BigDecimal(weight),
				null, null, null, null, waist == null ? null : new BigDecimal(waist), null, null);
	}

	@Test
	void shouldSaveATableOnTodayWhenOnlyTheCurrentMonthIsSent() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		var saved = service.create(member.getId(), table("2026-10", "80.4", "86"));

		assertThat(saved.period()).isEqualTo("2026-10");
		assertThat(saved.recordedOn()).isEqualTo(LocalDate.of(2026, 10, 28));
		assertThat(saved.heightCm()).isEqualByComparingTo("184");
		assertThat(saved.weightKg()).isEqualByComparingTo("80.4");
		assertThat(saved.waistCm()).isEqualByComparingTo("86");
		assertThat(saved.chestCm()).isNull();
	}

	@Test
	void shouldDateATableByTheDayTheMemberChose() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		var saved = service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 7), "81", null));

		assertThat(saved.recordedOn()).isEqualTo(LocalDate.of(2026, 10, 7));
		assertThat(saved.period()).isEqualTo("2026-10");
		assertThatThrownBy(() -> service.create(member.getId(), tableOn("2026-09", LocalDate.of(2026, 10, 7), "81", null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("birbirini tutmuyor");
	}

	@Test
	void shouldAllowFourTablesInAMonthAndRefuseAFifth() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.countByMemberIdAndPeriod(member.getId(), "2026-10")).thenReturn(3L);
		when(recordRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
		service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 21), "80", null));

		when(recordRepository.countByMemberIdAndPeriod(member.getId(), "2026-10")).thenReturn(4L);
		assertThatThrownBy(() -> service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 28), "80", null)))
				.isInstanceOf(ConflictException.class)
				.hasMessageContaining("10/2026")
				.hasMessageContaining("en fazla 4")
				.hasMessageContaining("değiştirilemez");
	}

	@Test
	void shouldRefuseADayThatAlreadyHasATableAndSendTheMemberToTheCoach() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.existsByMemberIdAndRecordedOn(member.getId(), LocalDate.of(2026, 10, 7))).thenReturn(true);

		assertThatThrownBy(() -> service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 7), "80", null)))
				.isInstanceOf(ConflictException.class)
				.hasMessageContaining("07.10.2026")
				.hasMessageContaining("değiştirilemez");
		verify(recordRepository, never()).save(any());
	}

	@Test
	void shouldRefuseAFutureDayButAcceptTodayAndEarlierOnes() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		assertThatThrownBy(() -> service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 29), "80", null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("Gelecekteki");
		assertThatThrownBy(() -> service.create(member.getId(), table("2026-11", "80", null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("Gelecekteki");
		service.create(member.getId(), tableOn(null, LocalDate.of(2026, 10, 28), "80", null));
		service.create(member.getId(), table("2025-01", "82", null));
	}

	@Test
	void shouldPutAnEarlierMonthFromAnOlderClientOnItsFirstFreeDay() {
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(recordRepository.existsByMemberIdAndRecordedOn(member.getId(), LocalDate.of(2026, 9, 1))).thenReturn(true);
		when(recordRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

		assertThat(service.create(member.getId(), table("2026-09", "80", null)).recordedOn()).isEqualTo(LocalDate.of(2026, 9, 2));
	}

	@Test
	void shouldNotSaveAnEmptyTableOrOneWithoutAMonth() {
		when(memberService.requireMember(member.getId())).thenReturn(member);

		assertThatThrownBy(() -> service.create(member.getId(),
				new UpsertMonthlyRecordRequest("2026-10", null, null, null, null, null, null, null, null, null, null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("En az bir değer");
		assertThatThrownBy(() -> service.create(member.getId(), table(null, "80", null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("Tarih seç");
	}

	@Test
	void shouldWriteNothingBeforeTheMemberHasConsentedToHealthData() {
		Member noConsent = new Member(UUID.randomUUID(), "b@example.com", "Bora", "", 180, new BigDecimal("70"), "yok",
				MemberStatus.ACTIVE, Instant.now());
		when(memberService.requireMember(noConsent.getId())).thenReturn(noConsent);

		assertThatThrownBy(() -> service.create(noConsent.getId(), table("2026-10", "70", null)))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("onay");
		verify(recordRepository, never()).save(any());
	}

	@Test
	void shouldLetTheCoachEditAndDeleteWithoutKnowingTheOwner() {
		MonthlyRecord record = new MonthlyRecord(UUID.randomUUID(), member, "2026-09", Instant.now());
		when(recordRepository.findById(record.getId())).thenReturn(Optional.of(record));

		assertThat(service.updateAsCoach(record.getId(), table("2026-09", "81", null)).weightKg()).isEqualByComparingTo("81");
		service.deleteAsCoach(record.getId());

		verify(recordRepository).delete(record);
	}

	@Test
	void shouldShowTheMonthTheWayTheMemberWritesIt() {
		assertThat(MonthlyRecordService.label("2026-10")).isEqualTo("10/2026");
	}
}
