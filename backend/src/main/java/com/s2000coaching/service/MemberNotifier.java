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

	private final MemberNotificationService notifications;

	public MemberNotifier(MemberNotificationService notifications) {
		this.notifications = notifications;
	}

	/**
	 * @param what what was answered, in the member's words ("mesajınıza", "form videonuza", …)
	 * @param path where to read it, e.g. {@code /uye/mesajlar}
	 */
	public void coachReplied(Member member, String what, String path) {
		notifications.record(member, "Koçunuz " + what + " yanıt verdi", path);
	}
}
