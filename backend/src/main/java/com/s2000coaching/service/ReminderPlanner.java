package com.s2000coaching.service;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Decides which reminders a member is due today. Pure, so every rule is testable without a
 * clock or a mail server.
 *
 * <p>Each reminder carries an {@code occasion}: the thing it is about (the membership end date,
 * the week, the last measurement). The same kind for the same occasion is sent once, ever; a new
 * occasion is a new reminder. That is what stops a member being mailed daily about the same
 * overdue measurement, while still reminding them again after they log one and lapse again.
 */
public final class ReminderPlanner {

	static final int MEMBERSHIP_NOTICE_DAYS = 7;

	private ReminderPlanner() {
	}

	/** {@code lastMonthlyPeriod} is the newest month ("2026-09") the member filled in a table for, or null. */
	public record Signals(String fullName, boolean remindersEnabled, boolean hasHealthConsent, LocalDate joinedOn,
			LocalDate membershipEnd, String lastMonthlyPeriod) {
	}

	public record Reminder(String kind, String occasion, String subject, String body) {
	}

	public static List<Reminder> plan(Signals s, LocalDate today, String siteUrl) {
		List<Reminder> due = new ArrayList<>();
		if (!s.remindersEnabled()) {
			return due;
		}
		String greeting = "Merhaba " + firstName(s.fullName()) + ",\n\n";
		String signature = "\n\nBu e-postaları Profilim sayfasından kapatabilirsin.\nSüleyman Emre ARLI\n" + siteUrl;

		if (s.membershipEnd() != null) {
			long left = ChronoUnit.DAYS.between(today, s.membershipEnd());
			String occasion = s.membershipEnd().toString();
			if (left > 1 && left <= MEMBERSHIP_NOTICE_DAYS) {
				due.add(new Reminder("MEMBERSHIP_ENDING", occasion, "Üyeliğin %d gün sonra bitiyor".formatted(left),
						greeting + "Üyelik süren %s tarihinde sona eriyor. Kesintisiz devam etmek için koçunla "
								.formatted(s.membershipEnd()) + "iletişime geçip ya da şuradan yenileyebilirsin: " + siteUrl + "/#paketler\nYenilemeyi erken yaparsan kalan "
								+ "günlerin kaybolmaz; yeni süre bitişin üstüne eklenir." + signature));
			} else if (left >= 0 && left <= 1) {
				due.add(new Reminder("MEMBERSHIP_LAST_DAY", occasion,
						left == 0 ? "Üyeliğin bugün bitiyor" : "Üyeliğin yarın bitiyor",
						greeting + "Üyelik süren %s tarihinde sona eriyor. Devam etmek için koçuna yaz ya da paketini yenile: "
								.formatted(s.membershipEnd()) + siteUrl + "/#paketler" + signature));
			} else if (left < 0 && left >= -MEMBERSHIP_NOTICE_DAYS) {
				due.add(new Reminder("MEMBERSHIP_ENDED", occasion, "Üyelik süren doldu",
						greeting + "Üyelik süren %s tarihinde sona erdi. Birlikte devam etmek istersen koçuna "
								.formatted(s.membershipEnd()) + "yazman ya da şuradan yenilemen yeterli: " + siteUrl + "/#paketler" + signature));
			}
		}

		// Monthly tables: once a month has passed without one, ask for it once.
		if (s.hasHealthConsent() && s.joinedOn() != null && s.joinedOn().isBefore(today.withDayOfMonth(1))) {
			String previous = YearMonth.from(today).minusMonths(1).toString();
			boolean missing = s.lastMonthlyPeriod() == null || s.lastMonthlyPeriod().compareTo(previous) < 0;
			if (missing) {
				due.add(new Reminder("MONTHLY_RECORD", previous, "Aylık ölçülerini gir",
						greeting + "Geçen ayın ölçü tablosunu (boy, kilo ve çevre ölçülerin) henüz girmedin. "
								+ "Kaydedilen veriler sonradan değiştirilemediği için sakin bir anda, doğru ölçerek gir: "
								+ siteUrl + "/uye/olcumlerim?sekme=aylik" + signature));
			}
		}
		return due;
	}

	private static String firstName(String fullName) {
		String trimmed = fullName == null ? "" : fullName.trim();
		int space = trimmed.indexOf(' ');
		return space > 0 ? trimmed.substring(0, space) : trimmed;
	}
}
