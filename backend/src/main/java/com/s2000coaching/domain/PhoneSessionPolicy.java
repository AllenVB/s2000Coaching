package com.s2000coaching.domain;

import java.time.Duration;
import java.time.Instant;

/**
 * How long somebody stays signed in on the phone app. The session moves forward while the app is used, so a person who
 * opens it every week never types the password again; one left alone for {@link #IDLE} ends, and none outlives
 * {@link #MAX_AGE}, so a token that leaked is not good for ever. The website's sessions keep their fixed length.
 */
final class PhoneSessionPolicy {

	static final Duration IDLE = Duration.ofDays(30);
	static final Duration MAX_AGE = Duration.ofDays(180);
	/** The end is only moved once it would gain this much: a write a day, not one per request. */
	static final Duration STEP = Duration.ofDays(1);

	private PhoneSessionPolicy() {
	}

	/** Where the end belongs for a session used at {@code now}. */
	static Instant expiryFor(Instant createdAt, Instant now) {
		Instant idleEnd = now.plus(IDLE);
		Instant lastEnd = createdAt.plus(MAX_AGE);
		return idleEnd.isBefore(lastEnd) ? idleEnd : lastEnd;
	}

	/** The end to store after a use at {@code now}: moved on when that gains at least {@link #STEP}, else as it was. */
	static Instant renewed(Instant createdAt, Instant expiresAt, Instant now) {
		Instant next = expiryFor(createdAt, now);
		return next.isBefore(expiresAt.plus(STEP)) ? expiresAt : next;
	}
}
