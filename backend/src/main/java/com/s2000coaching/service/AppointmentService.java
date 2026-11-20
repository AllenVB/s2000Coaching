package com.s2000coaching.service;

import com.s2000coaching.domain.AppointmentSlot;
import com.s2000coaching.domain.Member;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.AppointmentSlotRepository;
import com.s2000coaching.web.dto.AppointmentDtos.CoachSlot;
import com.s2000coaching.web.dto.AppointmentDtos.MemberView;
import com.s2000coaching.web.dto.AppointmentDtos.MyBooking;
import com.s2000coaching.web.dto.AppointmentDtos.OpenSlot;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Appointments without a calendar service: the coach opens times, a student books one, the coach says where they
 * meet (a Meet or Zoom link, or "WhatsApp'tan arayacağım"). The student is notified when the place is set and when
 * the coach cancels; a booking with no place yet shows in the coach's attention list.
 */
@Service
public class AppointmentService implements MemberDataEraser {

	/** A slot closer than this is no longer offered: the coach needs a moment to see it and send the link. */
	static final Duration BOOKING_NOTICE = Duration.ofHours(2);
	static final Duration MAX_AHEAD = Duration.ofDays(90);
	private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("dd.MM HH:mm");
	private static final DateTimeFormatter HOUR = DateTimeFormatter.ofPattern("HH:mm");

	private final AppointmentSlotRepository repository;
	private final MemberNotifier memberNotifier;
	private final CoachNotifier coachNotifier;
	private final Clock clock;

	public AppointmentService(AppointmentSlotRepository repository, MemberNotifier memberNotifier,
			CoachNotifier coachNotifier, Clock clock) {
		this.coachNotifier = coachNotifier;
		this.repository = repository;
		this.memberNotifier = memberNotifier;
		this.clock = clock;
	}

	// ---- coach ----

	/** Opens the given times; a time already open (or in the past) is skipped, not doubled. */
	@Transactional
	public List<CoachSlot> open(List<Instant> startsAt, int durationMinutes) {
		Instant now = Instant.now(clock);
		List<CoachSlot> created = new java.util.ArrayList<>();
		for (Instant start : new LinkedHashSet<>(startsAt)) {
			if (!start.isAfter(now)) {
				throw new BadRequestException("Geçmiş bir saate randevu açılamaz.");
			}
			if (start.isAfter(now.plus(MAX_AHEAD))) {
				throw new BadRequestException("Randevu en fazla 90 gün sonrasına açılabilir.");
			}
			if (!repository.existsByStartsAt(start)) {
				created.add(CoachSlot.from(repository.save(new AppointmentSlot(UUID.randomUUID(), start, durationMinutes, now))));
			}
		}
		return created;
	}

	/** From the start of today (so this morning's calls still show), soonest first. */
	@Transactional(readOnly = true)
	public List<CoachSlot> upcoming() {
		Instant startOfToday = java.time.LocalDate.now(clock).atStartOfDay(clock.getZone()).toInstant();
		return repository.findAllByStartsAtGreaterThanEqualOrderByStartsAtAsc(startOfToday).stream()
				.map(CoachSlot::from)
				.toList();
	}

	/** Deletes the slot; a student who had booked it is told it was cancelled. */
	@Transactional
	public void remove(UUID slotId) {
		AppointmentSlot slot = require(slotId);
		Member member = slot.getMember();
		repository.delete(slot);
		if (member != null && slot.getStartsAt().isAfter(Instant.now(clock))) {
			memberNotifier.appointment(member, "Koçun " + when(slot) + " randevusunu iptal etti", "/uye/mesajlar?sekme=randevu");
		}
	}

	/** Where they meet; the student is notified the first time and whenever it changes. */
	@Transactional
	public CoachSlot setLink(UUID slotId, String link) {
		AppointmentSlot slot = require(slotId);
		if (slot.getMember() == null) {
			throw new BadRequestException("Bu saat henüz alınmadı; bağlantı, öğrenci randevuyu alınca eklenir.");
		}
		String value = link == null || link.isBlank() ? null : link.trim();
		boolean changed = value != null && !value.equals(slot.getMeetingLink());
		slot.setMeetingLink(value);
		if (changed) {
			memberNotifier.appointment(slot.getMember(), when(slot) + " randevunun bağlantısı hazır", "/uye/mesajlar?sekme=randevu");
		}
		return CoachSlot.from(slot);
	}

	/** Booked, ahead and with no place to meet yet: one attention reason per student. */
	@Transactional(readOnly = true)
	public Map<UUID, AttentionScorer.Reason> attentionReasons() {
		return repository.findBookedWithoutLink(Instant.now(clock)).stream()
				.collect(Collectors.toMap(slot -> slot.getMember().getId(),
						slot -> new AttentionScorer.Reason("APPOINTMENT_LINK",
								when(slot) + " randevusu alındı, bağlantı eklenmedi", 3),
						(first, second) -> first));
	}

	/** How long before a call the student and the coach are reminded. */
	static final Duration REMINDER_AHEAD = Duration.ofHours(1);

	/**
	 * "Koçunla görüşmen yaklaşıyor: 14:20": to the student and the coach, once per booking, within the hour before the call. Run
	 * every few minutes by {@link AppointmentReminderJob}.
	 *
	 * @return how many bookings were reminded of
	 */
	@Transactional
	public int remindDue() {
		Instant now = Instant.now(clock);
		int reminded = 0;
		for (UUID id : repository.findDueReminders(now, now.plus(REMINDER_AHEAD))) {
			if (repository.claimReminder(id, now) == 0) {
				continue;
			}
			AppointmentSlot slot = require(id);
			String at = HOUR.format(slot.getStartsAt().atZone(clock.getZone()));
			memberNotifier.appointment(slot.getMember(), "Koçunla görüşmen yaklaşıyor: " + at, "/uye/mesajlar?sekme=randevu");
			coachNotifier.appointmentSoon(slot.getMember(), at);
			reminded++;
		}
		return reminded;
	}

	// ---- member ----

	@Transactional(readOnly = true)
	public MemberView viewFor(Member member) {
		Instant now = Instant.now(clock);
		List<MyBooking> mine = repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(member.getId(),
				now.minus(Duration.ofHours(3))).stream().map(MyBooking::from).toList();
		List<OpenSlot> open = repository.findAllByMemberIsNullAndStartsAtGreaterThanEqualOrderByStartsAtAsc(
				now.plus(BOOKING_NOTICE)).stream().map(OpenSlot::from).toList();
		return new MemberView(open, mine);
	}

	/** Every call the member booked, past and upcoming: for the member's data export. */
	@Transactional(readOnly = true)
	public List<MyBooking> bookingsOf(UUID memberId) {
		return repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(memberId, Instant.EPOCH).stream()
				.map(MyBooking::from)
				.toList();
	}

	/** One upcoming booking at a time, so a few students cannot take every time the coach opened. */
	@Transactional
	public MyBooking book(Member member, UUID slotId) {
		Instant now = Instant.now(clock);
		if (!repository.findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(member.getId(), now).isEmpty()) {
			throw new BadRequestException("Yaklaşan bir randevun zaten var; yenisini almak için önce onu iptal et.");
		}
		AppointmentSlot slot = require(slotId);
		if (slot.getStartsAt().isBefore(now.plus(BOOKING_NOTICE))) {
			throw new BadRequestException("Bu saat artık alınamıyor; daha ileri bir saat seç.");
		}
		if (repository.book(slotId, member, now) == 0) {
			throw new BadRequestException("Bu saati az önce başkası aldı; başka bir saat seç.");
		}
		coachNotifier.appointmentBooked(member, when(slot));
		return MyBooking.from(require(slotId));
	}

	/** Gives the time back before it starts; the slot opens for others again. */
	@Transactional
	public void cancel(Member member, UUID slotId) {
		AppointmentSlot slot = require(slotId);
		if (slot.getMember() == null || !slot.getMember().getId().equals(member.getId())) {
			throw new NotFoundException("Randevu bulunamadı.");
		}
		if (!slot.getStartsAt().isAfter(Instant.now(clock))) {
			throw new BadRequestException("Başlamış bir randevu iptal edilemez.");
		}
		repository.release(slotId, member.getId());
		coachNotifier.appointmentCancelled(member, when(slot));
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		// Their future times open up for others; the past ones only said who met the coach when, and go.
		repository.releaseFutureOf(memberId, Instant.now(clock));
		repository.deleteBookedBy(memberId);
	}

	private AppointmentSlot require(UUID slotId) {
		return repository.findById(slotId).orElseThrow(() -> new NotFoundException("Randevu bulunamadı."));
	}

	private String when(AppointmentSlot slot) {
		ZoneId zone = clock.getZone();
		return WHEN.format(slot.getStartsAt().atZone(zone));
	}
}
