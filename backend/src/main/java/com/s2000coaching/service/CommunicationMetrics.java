package com.s2000coaching.service;

import com.s2000coaching.domain.MessageSender;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * How the coach and the students are keeping in touch, as four numbers for the panel. Pure: handed what the database
 * holds and the time, so every figure is tested without one.
 */
public final class CommunicationMetrics {

	static final Duration WEEK = Duration.ofDays(7);
	/** How many quiet students the card names; the count covers all of them. */
	static final int SILENT_LISTED = 8;

	private CommunicationMetrics() {
	}

	public record Student(UUID id, String fullName) {
	}

	/** One message: who it belongs to, which side wrote it and when. */
	public record Sent(UUID memberId, MessageSender sender, Instant at) {
	}

	public record Silent(UUID memberId, String fullName, Instant lastMessageAt) {
	}

	/**
	 * @param messagesPerStudent last 7 days, both directions, per active student (one decimal)
	 * @param checkInsSubmitted active students with a check-in for {@code checkInWeek} (the last finished week)
	 * @param moodAnswered active students who answered "Bugün nasılsın?" at least once in the last 7 days
	 * @param silentCount active students with no message either way in the last 7 days; {@code silent} names the
	 *        quietest of them
	 */
	public record Result(int activeStudents, int coachMessages, int studentMessages, double messagesPerStudent,
			Integer averageReplyMinutes, int replies, int waitingOver24h, java.time.LocalDate checkInWeek,
			int checkInsSubmitted, int moodAnswered, int silentCount, List<Silent> silent) {
	}

	public static Result compute(List<Student> active, List<Sent> lastMonth, Map<UUID, Instant> lastMessageAt,
			java.time.LocalDate checkInWeek, Set<UUID> checkedIn, Set<UUID> moodAnswered,
			MessageService.ReplyStats reply, Instant now) {
		Set<UUID> activeIds = active.stream().map(Student::id).collect(java.util.stream.Collectors.toSet());
		Instant weekAgo = now.minus(WEEK);
		List<Sent> lastWeek = lastMonth.stream()
				.filter(sent -> !sent.at().isBefore(weekAgo) && activeIds.contains(sent.memberId()))
				.toList();
		int coach = (int) lastWeek.stream().filter(sent -> sent.sender() == MessageSender.COACH).count();
		int students = lastWeek.size() - coach;
		double perStudent = active.isEmpty() ? 0 : Math.round(lastWeek.size() * 10.0 / active.size()) / 10.0;

		List<Silent> silent = active.stream()
				.filter(student -> {
					Instant last = lastMessageAt.get(student.id());
					return last == null || last.isBefore(weekAgo);
				})
				.map(student -> new Silent(student.id(), student.fullName(), lastMessageAt.get(student.id())))
				// Never written to first, then the longest quiet.
				.sorted(Comparator.comparing(Silent::lastMessageAt, Comparator.nullsFirst(Comparator.naturalOrder()))
						.thenComparing(Silent::fullName))
				.toList();

		return new Result(active.size(), coach, students, perStudent, reply.averageMinutes(), reply.replies(),
				reply.waitingOver24h(), checkInWeek, (int) checkedIn.stream().filter(activeIds::contains).count(),
				(int) moodAnswered.stream().filter(activeIds::contains).count(), silent.size(),
				silent.stream().limit(SILENT_LISTED).toList());
	}
}
