package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.domain.MessageSender;
import com.s2000coaching.service.CommunicationMetrics.Sent;
import com.s2000coaching.service.CommunicationMetrics.Student;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CommunicationMetricsTest {

	private static final Instant NOW = Instant.parse("2026-11-18T12:00:00Z");
	private static final LocalDate WEEK = LocalDate.of(2026, 11, 9);
	private static final MessageService.ReplyStats REPLY = new MessageService.ReplyStats(42, 5, 1);

	private final Student ayse = new Student(UUID.randomUUID(), "Ayşe");
	private final Student ali = new Student(UUID.randomUUID(), "Ali");
	private final Student can = new Student(UUID.randomUUID(), "Can");
	private final UUID formerMember = UUID.randomUUID();

	private static Instant daysAgo(double days) {
		return NOW.minus(Duration.ofMinutes((long) (days * 24 * 60)));
	}

	@Test
	void countsTheLastWeekPerActiveStudentAndNamesTheQuietOnes() {
		List<Sent> month = List.of(
				new Sent(ayse.id(), MessageSender.MEMBER, daysAgo(2)),
				new Sent(ayse.id(), MessageSender.COACH, daysAgo(1.9)),
				new Sent(ali.id(), MessageSender.COACH, daysAgo(6.9)),
				new Sent(ali.id(), MessageSender.MEMBER, daysAgo(9)),
				new Sent(formerMember, MessageSender.MEMBER, daysAgo(1)));
		Map<UUID, Instant> last = Map.of(ayse.id(), daysAgo(1.9), ali.id(), daysAgo(6.9), can.id(), daysAgo(20),
				formerMember, daysAgo(1));

		var result = CommunicationMetrics.compute(List.of(ayse, ali, can), month, last, WEEK,
				Set.of(ayse.id(), formerMember), Set.of(ali.id(), can.id()), REPLY, NOW);

		assertThat(result.activeStudents()).isEqualTo(3);
		assertThat(result.coachMessages()).isEqualTo(2);
		assertThat(result.studentMessages()).isEqualTo(1);
		assertThat(result.messagesPerStudent()).isEqualTo(1.0);
		assertThat(result.averageReplyMinutes()).isEqualTo(42);
		assertThat(result.checkInWeek()).isEqualTo(WEEK);
		assertThat(result.checkInsSubmitted()).isEqualTo(1);
		assertThat(result.moodAnswered()).isEqualTo(2);
		assertThat(result.silentCount()).isEqualTo(1);
		assertThat(result.silent()).extracting(CommunicationMetrics.Silent::fullName).containsExactly("Can");
	}

	@Test
	void neverWrittenToComesFirstAndTheListIsCapped() {
		List<Student> roster = new ArrayList<>();
		Map<UUID, Instant> last = new java.util.HashMap<>();
		for (int index = 0; index < 10; index++) {
			Student student = new Student(UUID.randomUUID(), "Öğrenci " + index);
			roster.add(student);
			last.put(student.id(), daysAgo(8 + index));
		}
		Student fresh = new Student(UUID.randomUUID(), "Yeni");
		roster.add(fresh);

		var result = CommunicationMetrics.compute(roster, List.of(), last, WEEK, Set.of(), Set.of(), REPLY, NOW);

		assertThat(result.silentCount()).isEqualTo(11);
		assertThat(result.silent()).hasSize(CommunicationMetrics.SILENT_LISTED);
		assertThat(result.silent().getFirst().fullName()).isEqualTo("Yeni");
		assertThat(result.silent().getFirst().lastMessageAt()).isNull();
		assertThat(result.silent().get(1).fullName()).isEqualTo("Öğrenci 9");
		assertThat(result.messagesPerStudent()).isZero();
	}

	@Test
	void anEmptyRosterIsAllZeros() {
		var result = CommunicationMetrics.compute(List.of(), List.of(), Map.of(), WEEK, Set.of(), Set.of(),
				new MessageService.ReplyStats(null, 0, 0), NOW);
		assertThat(result.activeStudents()).isZero();
		assertThat(result.messagesPerStudent()).isZero();
		assertThat(result.averageReplyMinutes()).isNull();
		assertThat(result.silent()).isEmpty();
	}
}
