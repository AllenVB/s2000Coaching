package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberNotification;
import com.s2000coaching.repository.MemberNotificationRepository;
import com.s2000coaching.web.dto.MemberNotificationResponse;
import com.s2000coaching.web.dto.UnreadSummaryResponse;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The member's notification channel. The coach's replies land here instead of in the member's
 * inbox: an entry says that something was answered and where to read it, and the answer itself
 * stays behind the member's sign-in.
 *
 * <p>Written in the same transaction as the thing it announces, so there is no case where a reply
 * is saved and the member is never told — unlike an e-mail, which could only be sent after the
 * commit and could fail on its own.
 */
@Service
public class MemberNotificationService implements MemberDataEraser {

	/** The panel is a recent-history list, not an archive. */
	private static final int MAX_ENTRIES = 50;

	private final MemberNotificationRepository repository;

	public MemberNotificationService(MemberNotificationRepository repository) {
		this.repository = repository;
	}

	@Transactional
	public void record(Member member, String title, String linkPath) {
		repository.save(new MemberNotification(UUID.randomUUID(), member, title, linkPath, Instant.now()));
	}

	@Transactional(readOnly = true)
	public List<MemberNotificationResponse> list(UUID memberId) {
		return repository.findAllByMemberIdOrderByCreatedAtDesc(memberId, PageRequest.of(0, MAX_ENTRIES))
				.stream()
				.map(MemberNotificationResponse::from)
				.toList();
	}

	/** The badge: polled, so it must not mark anything read. */
	@Transactional(readOnly = true)
	public UnreadSummaryResponse unread(UUID memberId) {
		long unread = repository.countByMemberIdAndReadAtIsNull(memberId);
		List<MemberNotification> newest =
				repository.findAllByMemberIdOrderByCreatedAtDesc(memberId, PageRequest.of(0, 1));
		return new UnreadSummaryResponse(unread, newest.isEmpty() ? null : newest.getFirst().getCreatedAt());
	}

	/** Opening the panel is the act of reading it. */
	@Transactional
	public void markAllRead(UUID memberId) {
		Instant now = Instant.now();
		repository.findAllByMemberIdAndReadAtIsNull(memberId).forEach(entry -> entry.markRead(now));
	}

	/**
	 * The member clears an entry from their own panel (a swipe on the phone). Someone else's entry, or one already gone,
	 * is simply not there: nothing is said about whether it exists.
	 */
	@Transactional
	public void delete(UUID memberId, UUID notificationId) {
		repository.deleteByIdAndMemberId(notificationId, memberId);
	}

	/** "Tümünü temizle": the member's panel starts empty again. */
	@Transactional
	public void deleteAll(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}
}
