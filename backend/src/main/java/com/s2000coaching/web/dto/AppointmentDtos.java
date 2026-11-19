package com.s2000coaching.web.dto;

import com.s2000coaching.domain.AppointmentSlot;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Appointments: what the coach and the student send and get back. */
public final class AppointmentDtos {

	private AppointmentDtos() {
	}

	/** Several times at once ("Perşembe 10:00, 10:30, 11:00"), all the same length. */
	public record CreateSlots(@NotEmpty @Size(max = 50) List<@NotNull Instant> startsAt,
			@NotNull @Min(10) @Max(180) Integer durationMinutes) {
	}

	public record SetLink(@Size(max = 300) String meetingLink) {
	}

	/** The coach's view: who booked it and where they meet. */
	public record CoachSlot(UUID id, Instant startsAt, int durationMinutes, UUID memberId, String memberName,
			Instant bookedAt, String meetingLink) {

		public static CoachSlot from(AppointmentSlot slot) {
			return new CoachSlot(slot.getId(), slot.getStartsAt(), slot.getDurationMinutes(),
					slot.getMember() == null ? null : slot.getMember().getId(),
					slot.getMember() == null ? null : slot.getMember().getFullName(), slot.getBookedAt(),
					slot.getMeetingLink());
		}
	}

	/** An open time as a student sees it: nothing about anyone else. */
	public record OpenSlot(UUID id, Instant startsAt, int durationMinutes) {

		public static OpenSlot from(AppointmentSlot slot) {
			return new OpenSlot(slot.getId(), slot.getStartsAt(), slot.getDurationMinutes());
		}
	}

	public record MyBooking(UUID id, Instant startsAt, int durationMinutes, String meetingLink) {

		public static MyBooking from(AppointmentSlot slot) {
			return new MyBooking(slot.getId(), slot.getStartsAt(), slot.getDurationMinutes(), slot.getMeetingLink());
		}
	}

	public record MemberView(List<OpenSlot> open, List<MyBooking> mine) {
	}
}
