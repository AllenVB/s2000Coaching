package com.s2000coaching.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Decides which gentle nudges a member is due today, for the members who are paying and then go quiet. Pure, so every
 * rule is testable without a clock or a database.
 *
 * <p>These are notifications inside the app (and on the phone if the member turned those on), never e-mail: the
 * inbox is kept for codes, the monthly reminders, payment and offers. Like the reminder e-mails, each nudge has an
 * {@code occasion}, and the same kind for the same occasion is sent once. A lapse therefore produces at most two
 * nudges (after a week, and after two), however long it lasts, and a member who comes back and lapses again starts a
 * new count.
 */
public final class RetentionPlanner {

	static final int FIRST_NUDGE_DAYS = 7;
	static final int SECOND_NUDGE_DAYS = 14;
	/** The monthly summary is offered during the first days of the month, so one missed run does not skip a month. */
	static final int SUMMARY_WINDOW_DAYS = 3;

	private RetentionPlanner() {
	}

	/**
	 * @param lastWorkout the newest day a workout was logged, or null
	 * @param membershipEnd the end of the member's latest period, or null if they never had one
	 */
	public record Signals(boolean remindersEnabled, boolean hasHealthConsent, LocalDate joinedOn, LocalDate lastWorkout,
			LocalDate membershipEnd) {
	}

	public record Nudge(String kind, String occasion, String title, String path) {
	}

	public static List<Nudge> plan(Signals s, LocalDate today) {
		List<Nudge> due = new ArrayList<>();
		// Only members who chose to hear from the service, are logging at all, and are within a paid period.
		if (!s.remindersEnabled() || !s.hasHealthConsent() || s.membershipEnd() == null
				|| s.membershipEnd().isBefore(today)) {
			return due;
		}
		// A member who never logged a workout is measured from the day they joined, so a new member gets a week's grace.
		LocalDate since = s.lastWorkout() != null ? s.lastWorkout() : s.joinedOn();
		long quietDays = ChronoUnit.DAYS.between(since, today);
		String occasion = since.toString();
		if (quietDays >= SECOND_NUDGE_DAYS) {
			due.add(new Nudge("QUIET_WORKOUT_2", occasion,
					"İki haftadır antrenman kaydı yok. Zorlandığın bir şey varsa koçuna yaz, birlikte çözelim.",
					"/uye/mesajlar"));
		}
		else if (quietDays >= FIRST_NUDGE_DAYS) {
			due.add(new Nudge("QUIET_WORKOUT_1", occasion,
					"Bir haftadan uzun süredir antrenman kaydı yok. Bu haftaki antrenmanını girer misin?",
					"/uye/gunluk"));
		}
		YearMonth previous = YearMonth.from(today).minusMonths(1);
		if (today.getDayOfMonth() <= SUMMARY_WINDOW_DAYS && s.lastWorkout() != null
				&& !s.lastWorkout().isBefore(previous.atDay(1))) {
			due.add(new Nudge("MONTHLY_SUMMARY", previous.toString(), "Geçen ayın özeti hazır: antrenman ve ölçümlerine bak.",
					"/uye/programlarim"));
		}
		return due;
	}
}
