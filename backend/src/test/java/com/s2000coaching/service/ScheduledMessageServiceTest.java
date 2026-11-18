package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.ScheduledMessage;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.ScheduledMessageRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

class ScheduledMessageServiceTest {

	private static final Instant NOW = Instant.parse("2026-11-18T21:30:00Z");

	private final ScheduledMessageRepository repository = mock(ScheduledMessageRepository.class);
	private final MemberService memberService = mock(MemberService.class);
	private final MessageService messageService = mock(MessageService.class);
	private final PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
	private final ScheduledMessageService service;
	private final Member ayse = member("Ayşe");
	private final Member ali = member("Ali");

	ScheduledMessageServiceTest() {
		when(transactions.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
		when(repository.save(any())).thenAnswer(call -> call.getArgument(0));
		when(memberService.requireMember(ayse.getId())).thenReturn(ayse);
		when(memberService.requireMember(ali.getId())).thenReturn(ali);
		service = new ScheduledMessageService(repository, memberService, messageService, transactions,
				Clock.fixed(NOW, ZoneId.of("Europe/Istanbul")));
	}

	private static Member member(String name) {
		return new Member(UUID.randomUUID(), name + "@example.com", name, "+905551112233", 170, new BigDecimal("70"), null,
				MemberStatus.ACTIVE, Instant.parse("2026-01-01T00:00:00Z"));
	}

	@Test
	void schedulesOnePerStudentOnceEachWithTheTextTrimmed() {
		Instant morning = Instant.parse("2026-11-19T05:00:00Z");
		var rows = service.schedule(List.of(ayse.getId(), ali.getId(), ayse.getId()), "  Günaydın, bugün bacak günü  ", morning);
		assertThat(rows).extracting(row -> row.memberName()).containsExactly("Ayşe", "Ali");
		assertThat(rows).allSatisfy(row -> {
			assertThat(row.body()).isEqualTo("Günaydın, bugün bacak günü");
			assertThat(row.sendAt()).isEqualTo(morning);
		});
		verify(repository, times(2)).save(any());
	}

	@Test
	void refusesTheNextMinuteThePastAndBeyondSixtyDays() {
		assertThatThrownBy(() -> service.schedule(List.of(ayse.getId()), "x", NOW.plusSeconds(30)))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.schedule(List.of(ayse.getId()), "x", NOW.minus(Duration.ofHours(1))))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.schedule(List.of(ayse.getId()), "x", NOW.plus(Duration.ofDays(61))))
				.isInstanceOf(BadRequestException.class);
		verify(repository, never()).save(any());
	}

	@Test
	void sendsWhatIsDueOnceAndKeepsGoingPastAFailure() {
		var due = new ScheduledMessage(UUID.randomUUID(), ayse, "Günaydın", NOW.minusSeconds(10), NOW.minusSeconds(3600));
		var taken = new ScheduledMessage(UUID.randomUUID(), ali, "Başkası gönderdi", NOW.minusSeconds(10), NOW.minusSeconds(3600));
		var failing = new ScheduledMessage(UUID.randomUUID(), ali, "Hata", NOW.minusSeconds(5), NOW.minusSeconds(3600));
		var after = new ScheduledMessage(UUID.randomUUID(), ali, "Sonraki", NOW, NOW.minusSeconds(3600));
		when(repository.findDueIds(NOW)).thenReturn(List.of(due.getId(), taken.getId(), failing.getId(), after.getId()));
		when(repository.claim(due.getId(), NOW)).thenReturn(1);
		when(repository.claim(taken.getId(), NOW)).thenReturn(0);
		when(repository.claim(failing.getId(), NOW)).thenReturn(1);
		when(repository.claim(after.getId(), NOW)).thenReturn(1);
		when(repository.findById(due.getId())).thenReturn(Optional.of(due));
		when(repository.findById(failing.getId())).thenReturn(Optional.of(failing));
		when(repository.findById(after.getId())).thenReturn(Optional.of(after));
		doThrow(new IllegalStateException("db")).when(messageService).sendAsCoach(ali.getId(), "Hata");

		assertThat(service.sendDue()).isEqualTo(2);
		verify(messageService).sendAsCoach(ayse.getId(), "Günaydın");
		verify(messageService).sendAsCoach(ali.getId(), "Sonraki");
		verify(messageService, never()).sendAsCoach(eq(ali.getId()), eq("Başkası gönderdi"));
		// The failed one's transaction is rolled back, so its claim is undone and it is tried again next minute.
		verify(transactions).rollback(any());
	}

	@Test
	void onlyAMessageStillWaitingCanBeCancelled() {
		UUID id = UUID.randomUUID();
		when(repository.deletePending(id)).thenReturn(1, 0);
		service.cancel(id);
		assertThatThrownBy(() -> service.cancel(id)).isInstanceOf(NotFoundException.class);
		verify(messageService, never()).sendAsCoach(any(), anyString());
	}
}
