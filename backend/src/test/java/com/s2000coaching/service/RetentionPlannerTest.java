package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.RetentionPlanner.Nudge;
import com.s2000coaching.service.RetentionPlanner.Signals;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class RetentionPlannerTest {

	private static final LocalDate TODAY = LocalDate.parse("2026-11-20");

	private static Signals member(LocalDate lastWorkout, LocalDate membershipEnd) {
		return new Signals(true, true, LocalDate.parse("2026-08-01"), lastWorkout, membershipEnd);
	}

	private static List<String> kinds(List<Nudge> nudges) {
		return nudges.stream().map(Nudge::kind).toList();
	}

	@Test
	void shouldStayQuietWhileTheMemberKeepsLogging() {
		assertThat(RetentionPlanner.plan(member(TODAY.minusDays(3), TODAY.plusDays(40)), TODAY)).isEmpty();
	}

	@Test
	void shouldNudgeGentlyAfterAWeekAndPointToTheLog() {
		List<Nudge> due = RetentionPlanner.plan(member(TODAY.minusDays(8), TODAY.plusDays(40)), TODAY);

		assertThat(kinds(due)).containsExactly("QUIET_WORKOUT_1");
		assertThat(due.get(0).path()).isEqualTo("/uye/gunluk");
		assertThat(due.get(0).occasion()).isEqualTo(TODAY.minusDays(8).toString());
	}

	@Test
	void shouldEscalateOnceAfterTwoWeeksToTheCoachsMessagesInsteadOfRepeating() {
		List<Nudge> due = RetentionPlanner.plan(member(TODAY.minusDays(15), TODAY.plusDays(40)), TODAY);

		assertThat(kinds(due)).containsExactly("QUIET_WORKOUT_2");
		assertThat(due.get(0).path()).isEqualTo("/uye/mesajlar");
		// The same lapse keeps the same occasion, so a run tomorrow finds both already sent.
		assertThat(RetentionPlanner.plan(member(TODAY.minusDays(15), TODAY.plusDays(40)), TODAY.plusDays(1)).get(0).occasion())
				.isEqualTo(due.get(0).occasion());
	}

	@Test
	void shouldGiveANewMemberAWeekOfGraceThenCountFromTheDayTheyJoined() {
		LocalDate joined = TODAY.minusDays(5);
		assertThat(RetentionPlanner.plan(new Signals(true, true, joined, null, TODAY.plusDays(30)), TODAY)).isEmpty();

		List<Nudge> due = RetentionPlanner.plan(new Signals(true, true, TODAY.minusDays(9), null, TODAY.plusDays(30)), TODAY);
		assertThat(kinds(due)).containsExactly("QUIET_WORKOUT_1");
	}

	@Test
	void shouldNotNagSomeoneWhoseMembershipEndedOrWhoNeverHadOne() {
		assertThat(RetentionPlanner.plan(member(TODAY.minusDays(30), TODAY.minusDays(1)), TODAY)).isEmpty();
		assertThat(RetentionPlanner.plan(member(TODAY.minusDays(30), null), TODAY)).isEmpty();
		// The last day still counts as inside the period.
		assertThat(RetentionPlanner.plan(member(TODAY.minusDays(8), TODAY), TODAY)).hasSize(1);
	}

	@Test
	void shouldRespectTheMemberChoiceToBeLeftAloneAndTheMissingHealthConsent() {
		assertThat(RetentionPlanner.plan(new Signals(false, true, TODAY.minusDays(90), TODAY.minusDays(30), TODAY.plusDays(5)), TODAY)).isEmpty();
		assertThat(RetentionPlanner.plan(new Signals(true, false, TODAY.minusDays(90), TODAY.minusDays(30), TODAY.plusDays(5)), TODAY)).isEmpty();
	}

	@Test
	void shouldOfferLastMonthsSummaryAtTheStartOfAMonthToMembersWhoWorkedOut() {
		LocalDate firstOfMonth = LocalDate.parse("2026-12-02");
		List<Nudge> due = RetentionPlanner.plan(member(LocalDate.parse("2026-11-28"), LocalDate.parse("2027-01-30")), firstOfMonth);

		assertThat(kinds(due)).containsExactly("MONTHLY_SUMMARY");
		assertThat(due.get(0).occasion()).isEqualTo("2026-11");
	}

	@Test
	void shouldOfferNoSummaryLaterInTheMonthOrToSomeoneWithoutActivityLastMonth() {
		assertThat(kinds(RetentionPlanner.plan(member(TODAY.minusDays(2), TODAY.plusDays(40)), TODAY))).doesNotContain("MONTHLY_SUMMARY");
		LocalDate early = LocalDate.parse("2026-12-02");
		assertThat(kinds(RetentionPlanner.plan(member(LocalDate.parse("2026-10-05"), LocalDate.parse("2027-01-30")), early)))
				.doesNotContain("MONTHLY_SUMMARY");
		assertThat(kinds(RetentionPlanner.plan(member(null, LocalDate.parse("2027-01-30")), early))).doesNotContain("MONTHLY_SUMMARY");
	}
}
