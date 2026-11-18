package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.MoodTrend.Entry;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class MoodTrendTest {

	private static final LocalDate TODAY = LocalDate.of(2026, 11, 18);

	private static Entry on(int daysAgo, int energy, int sleep, int motivation) {
		return new Entry(TODAY.minusDays(daysAgo), energy, sleep, motivation);
	}

	@Test
	void nothingToSayWithoutAnswersOrWhenSteady() {
		assertThat(MoodTrend.reason(List.of(), TODAY)).isNull();
		List<Entry> steady = new ArrayList<>();
		for (int day = 0; day < 14; day++) {
			steady.add(on(day, 4, 4, 4));
		}
		assertThat(MoodTrend.reason(steady, TODAY)).isNull();
	}

	@Test
	void threeLowDaysInARowAreFlagged() {
		var reason = MoodTrend.reason(List.of(on(0, 2, 2, 1), on(1, 2, 2, 2), on(3, 1, 3, 2), on(5, 5, 5, 5)), TODAY);
		assertThat(reason).isNotNull();
		assertThat(reason.code()).isEqualTo("LOW_MOOD");
		assertThat(reason.severity()).isEqualTo(3);
	}

	@Test
	void oneGoodDayBreaksTheLowStreak() {
		assertThat(MoodTrend.reason(List.of(on(0, 4, 4, 4), on(1, 1, 1, 1), on(2, 1, 1, 1)), TODAY)).isNull();
	}

	@Test
	void aFallOfAPointInOneScoreIsFlaggedWithTheWorstOne() {
		List<Entry> entries = List.of(
				on(8, 4, 4, 5), on(10, 4, 4, 4), on(12, 4, 4, 4),
				on(0, 4, 4, 2), on(2, 4, 3, 3), on(4, 4, 4, 3));
		var reason = MoodTrend.reason(entries, TODAY);
		assertThat(reason).isNotNull();
		assertThat(reason.code()).isEqualTo("MOOD_FALLING");
		assertThat(reason.label()).isEqualTo("Bu hafta motivasyon düşüyor (4,3 → 2,7)");
	}

	@Test
	void aFallNeedsThreeAnswersInEachWeek() {
		List<Entry> entries = List.of(on(8, 5, 5, 5), on(10, 5, 5, 5), on(0, 3, 3, 3), on(2, 3, 3, 3), on(4, 3, 3, 3));
		assertThat(MoodTrend.reason(entries, TODAY)).isNull();
	}

	@Test
	void answersOlderThanTwoWeeksAreIgnored() {
		List<Entry> entries = List.of(on(14, 5, 5, 5), on(15, 5, 5, 5), on(16, 5, 5, 5), on(0, 3, 3, 3), on(1, 3, 3, 3),
				on(2, 3, 3, 3));
		assertThat(MoodTrend.reason(entries, TODAY)).isNull();
	}

	@Test
	void anExtraReasonJoinsTheMembersItemOrStartsOne() {
		var member = new com.s2000coaching.domain.Member(java.util.UUID.randomUUID(), "ada@example.com", "Ada Deniz",
				"+905551112233", 170, java.math.BigDecimal.valueOf(60), null, com.s2000coaching.domain.MemberStatus.ACTIVE,
				java.time.Instant.parse("2026-01-01T00:00:00Z"));
		var mood = new AttentionScorer.Reason("LOW_MOOD", "düşük", 3);
		var alone = AttentionService.withReason(null, member, mood);
		assertThat(alone.score()).isEqualTo(3);
		assertThat(alone.reasons()).containsExactly(mood);

		var message = new AttentionScorer.Reason("MESSAGE", "mesaj", 4);
		var steps = new AttentionScorer.Reason("NO_STEPS", "adım", 1);
		var joined = AttentionService.withReason(
				new AttentionScorer.Item(member.getId(), "Ada Deniz", 5, List.of(message, steps)), member, mood);
		assertThat(joined.score()).isEqualTo(8);
		assertThat(joined.reasons()).containsExactly(message, mood, steps);
		assertThat(AttentionService.withReason(null, member, null)).isNull();
	}
}
