package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.AppointmentSlot;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.AppointmentSlotRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class AppointmentServiceTest {

	private static final Instant NOW = Instant.parse("2026-11-18T09:00:00Z");

	private final AppointmentSlotRepository repository = mock(AppointmentSlotRepository.class);
	private final MemberNotifier notifier = mock(MemberNotifier.class);
	private final CoachNotifier coachNotifier = mock(CoachNotifier.class);
	private final AppointmentService service = new AppointmentService(repository, notifier, coachNotifier,
			Clock.fixed(NOW, ZoneId.of("Europe/Istanbul")));
	private final Member ayse = member("Ayşe");
	private final Member ali = member("Ali");

	AppointmentServiceTest() {
		when(repository.save(any())).thenAnswer(call -> call.getArgument(0));
	}

	private static Member member(String name) {
		return new Member(UUID.randomUUID(), name + "@example.com", name, "+905551112233", 170, new BigDecimal("70"), null,
				MemberStatus.ACTIVE, Instant.parse("2026-01-01T00:00:00Z"));
	}

	private AppointmentSlot slot(Duration fromNow, Member bookedBy) {
		AppointmentSlot slot = new AppointmentSlot(UUID.randomUUID(), NOW.plus(fromNow), 30, NOW);
		ReflectionTestUtils.setField(slot, "member", bookedBy);
		when(repository.findById(slot.getId())).thenReturn(Optional.of(slot));
		return slot;
	}

	@Test
	void opensEachNewTimeOnceAndRefusesThePast() {
		Instant ten = NOW.plus(Duration.ofDays(1));
		Instant half = ten.plus(Duration.ofMinutes(30));
		when(repository.existsByStartsAt(half)).thenReturn(true);
		assertThat(service.open(List.of(ten, ten, half), 30)).extracting(s -> s.startsAt()).containsExactly(ten);
		verify(repository, times(1)).save(any());

		assertThatThrownBy(() -> service.open(List.of(NOW.minusSeconds(60)), 30)).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.open(List.of(NOW.plus(Duration.ofDays(91))), 30)).isInstanceOf(BadRequestException.class);
	}

	@Test
	void booksAnOpenTimeOnlyWithNoOtherUpcomingBookingAndEnoughNotice() {
		AppointmentSlot tomorrow = slot(Duration.ofDays(1), null);
		when(repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(ayse.getId(), NOW)).thenReturn(List.of());
		when(repository.book(tomorrow.getId(), ayse, NOW)).thenReturn(1);
		assertThat(service.book(ayse, tomorrow.getId()).id()).isEqualTo(tomorrow.getId());
		verify(coachNotifier).appointmentBooked(ayse, "19.11 12:00");

		when(repository.book(tomorrow.getId(), ali, NOW)).thenReturn(0);
		when(repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(ali.getId(), NOW)).thenReturn(List.of());
		assertThatThrownBy(() -> service.book(ali, tomorrow.getId())).hasMessageContaining("başkası aldı");

		AppointmentSlot soon = slot(Duration.ofMinutes(90), null);
		assertThatThrownBy(() -> service.book(ali, soon.getId())).hasMessageContaining("artık alınamıyor");

		when(repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(ayse.getId(), NOW))
				.thenReturn(List.of(tomorrow));
		assertThatThrownBy(() -> service.book(ayse, slot(Duration.ofDays(2), null).getId()))
				.hasMessageContaining("zaten var");
	}

	@Test
	void aStudentCancelsOnlyTheirOwnBookingBeforeItStarts() {
		AppointmentSlot mine = slot(Duration.ofHours(5), ayse);
		service.cancel(ayse, mine.getId());
		verify(repository).release(mine.getId(), ayse.getId());
		verify(coachNotifier).appointmentCancelled(ayse, "18.11 17:00");

		assertThatThrownBy(() -> service.cancel(ali, mine.getId())).isInstanceOf(NotFoundException.class);
		AppointmentSlot started = slot(Duration.ofMinutes(-5), ayse);
		assertThatThrownBy(() -> service.cancel(ayse, started.getId())).isInstanceOf(BadRequestException.class);
	}

	@Test
	void theStudentHearsAboutTheLinkOnceAndAboutACancellation() {
		AppointmentSlot booked = slot(Duration.ofDays(1), ayse);
		service.setLink(booked.getId(), " https://meet.google.com/abc-defg-hij ");
		service.setLink(booked.getId(), "https://meet.google.com/abc-defg-hij");
		verify(notifier, times(1)).appointment(eq(ayse), eq("19.11 12:00 randevunun bağlantısı hazır"), anyString());
		assertThat(booked.getMeetingLink()).isEqualTo("https://meet.google.com/abc-defg-hij");

		assertThatThrownBy(() -> service.setLink(slot(Duration.ofDays(1), null).getId(), "x"))
				.isInstanceOf(BadRequestException.class);

		service.remove(booked.getId());
		verify(notifier).appointment(eq(ayse), eq("Koçun 19.11 12:00 randevusunu iptal etti"), anyString());
		AppointmentSlot open = slot(Duration.ofDays(1), null);
		service.remove(open.getId());
		verify(notifier, times(2)).appointment(any(), anyString(), anyString());
	}

	@Test
	void remindsTheStudentAndTheCoachOnceWithinTheHourBefore() {
		AppointmentSlot soon = slot(Duration.ofMinutes(50), ayse);
		AppointmentSlot alreadyClaimed = slot(Duration.ofMinutes(40), ali);
		when(repository.findDueReminders(NOW, NOW.plus(Duration.ofHours(1))))
				.thenReturn(List.of(soon.getId(), alreadyClaimed.getId()));
		when(repository.claimReminder(soon.getId(), NOW)).thenReturn(1);
		when(repository.claimReminder(alreadyClaimed.getId(), NOW)).thenReturn(0);

		assertThat(service.remindDue()).isEqualTo(1);
		verify(notifier).appointment(eq(ayse), eq("Koçunla görüşmen yaklaşıyor: 12:50"), anyString());
		verify(coachNotifier).appointmentSoon(ayse, "12:50");
		verify(notifier, never()).appointment(eq(ali), anyString(), anyString());
	}

	@Test
	void aBookingWithNowhereToMeetIsAnAttentionReason() {
		AppointmentSlot booked = slot(Duration.ofDays(1), ayse);
		when(repository.findBookedWithoutLink(NOW)).thenReturn(List.of(booked));
		var reasons = service.attentionReasons();
		assertThat(reasons).containsOnlyKeys(ayse.getId());
		assertThat(reasons.get(ayse.getId()).label()).isEqualTo("19.11 12:00 randevusu alındı, bağlantı eklenmedi");
		verify(notifier, never()).appointment(any(), anyString(), anyString());
	}
}
