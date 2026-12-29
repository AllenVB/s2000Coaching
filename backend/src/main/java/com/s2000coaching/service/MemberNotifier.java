package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import org.springframework.stereotype.Component;

/**
 * Tells a member the coach has answered — in the app, not by e-mail.
 *
 * <p>The coach's answers are health and coaching content, so a notification carries only that
 * there is one and where to read it; the answer itself never leaves the member's own area. It used
 * to go out as mail as well, which meant the coach could not write without something landing in
 * the member's inbox. Now the conversation lives in the app and the inbox is kept for the few
 * things that have to reach the member when they are not signed in: verification codes, the
 * monthly reminders, payment and offers.
 *
 * <p>The entry is written in the same transaction as the answer it announces, so a saved reply
 * always has its notification.
 */
@Component
public class MemberNotifier {

	private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(MemberNotifier.class);

	private final MemberNotificationService notifications;
	private final PushService push;

	public MemberNotifier(MemberNotificationService notifications, PushService push) {
		this.notifications = notifications;
		this.push = push;
	}

	/**
	 * @param what what was answered, in the member's words ("mesajına", "form videona", …)
	 * @param path where to read it, e.g. {@code /uye/mesajlar}
	 */
	public void coachReplied(Member member, String what, String path) {
		announce(member, "Koçun " + what + " yanıt verdi", path);
	}

	/** A message from the coach that answers nothing in particular: a plan update, an announcement, a first word. */
	public void coachWrote(Member member, String path) {
		announce(member, "Koçundan yeni mesaj", path);
	}

	/** "Koçun Push antrenmanına 🔥 bıraktı" / "… yorum yaptı". */
	public void coachReactedToWorkout(Member member, String dayName, String reaction, boolean commented) {
		String what = commented ? "yorum yaptı" : reaction + " bıraktı";
		announce(member, "Koçun " + dayName + " antrenmanına " + what, "/uye/gunluk");
	}

	/** An appointment changed: booked place set, or cancelled by the coach. */
	public void appointment(Member member, String title, String path) {
		announce(member, title, path);
	}

	/** "Koçun yeni antrenman planını hazırladı". */
	public void plansReady(Member member, String title, String path) {
		announce(member, title, "Görmek için dokun.", path);
	}

	private void announce(Member member, String title, String path) {
		announce(member, title, "Okumak için dokun.", path);
	}

	private void announce(Member member, String title, String body, String path) {
		notifications.record(member, title, path);
		// And to the phone (the app, or a browser that allowed it). The bell above is the record; a push that fails
		// must not undo the answer that was just saved.
		try {
			push.notify(member, title, body, path);
		} catch (RuntimeException e) {
			log.warn("Bildirim telefona gönderilemedi: {}", e.getMessage());
		}
	}
}
