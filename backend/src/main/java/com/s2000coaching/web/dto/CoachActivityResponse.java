package com.s2000coaching.web.dto;

import com.s2000coaching.domain.WorkoutLog;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * One thing a member did, as the coach's activity panel shows it. {@code recordedAt} is when the
 * member saved it, which is what the panel sorts and counts by; {@code performedOn} is the day
 * they say they trained, and the two differ whenever a session is written up later.
 */
public record CoachActivityResponse(
		UUID id,
		UUID memberId,
		String memberName,
		int memberNumber,
		String dayName,
		LocalDate performedOn,
		Instant recordedAt,
		String note,
		List<SetLogResponse> sets) {

	public static CoachActivityResponse from(WorkoutLog log) {
		return new CoachActivityResponse(
				log.getId(),
				log.getMember().getId(),
				log.getMember().getFullName(),
				log.getMember().getMemberNumber(),
				log.getDay().getName(),
				log.getPerformedOn(),
				log.getUpdatedAt(),
				log.getNote(),
				WorkoutLogResponse.from(log).sets());
	}
}
