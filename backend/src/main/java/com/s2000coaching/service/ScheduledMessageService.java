package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.ScheduledMessage;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.ScheduledMessageRepository;
import com.s2000coaching.web.dto.ScheduledMessageResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Messages the coach writes now and the student gets later: written at night, read at 08:00. A job checks every
 * minute and sends what is due through the ordinary coach send, so the thread, the notification and the phone push
 * are exactly those of a message typed at that moment.
 */
@Service
public class ScheduledMessageService implements MemberDataEraser {

	private static final Logger log = LoggerFactory.getLogger(ScheduledMessageService.class);
	/** Further ahead than this is more likely a typo in the year than a plan. */
	static final Duration MAX_AHEAD = Duration.ofDays(60);

	private final ScheduledMessageRepository repository;
	private final MemberService memberService;
	private final MessageService messageService;
	private final TransactionTemplate transaction;
	private final Clock clock;

	public ScheduledMessageService(ScheduledMessageRepository repository, MemberService memberService,
			MessageService messageService, PlatformTransactionManager transactionManager, Clock clock) {
		this.repository = repository;
		this.memberService = memberService;
		this.messageService = messageService;
		this.transaction = new TransactionTemplate(transactionManager);
		this.clock = clock;
	}

	@Transactional
	public List<ScheduledMessageResponse> schedule(List<UUID> memberIds, String body, Instant sendAt) {
		Instant now = Instant.now(clock);
		if (!sendAt.isAfter(now.plusSeconds(60))) {
			throw new BadRequestException("Gönderim zamanı en az bir dakika sonrası olmalı; hemen göndermek için Gönder'e bas.");
		}
		if (sendAt.isAfter(now.plus(MAX_AHEAD))) {
			throw new BadRequestException("Mesaj en fazla 60 gün sonrasına zamanlanabilir.");
		}
		String text = body.trim();
		return new LinkedHashSet<>(memberIds).stream()
				.map(memberService::requireMember)
				.map(member -> repository.save(new ScheduledMessage(UUID.randomUUID(), member, text, sendAt, now)))
				.map(ScheduledMessageResponse::from)
				.toList();
	}

	/** Everything still waiting, soonest first; {@code memberId} null for every student. */
	@Transactional(readOnly = true)
	public List<ScheduledMessageResponse> pending(UUID memberId) {
		List<ScheduledMessage> rows = memberId == null ? repository.findAllBySentAtIsNullOrderBySendAtAsc()
				: repository.findAllByMemberIdAndSentAtIsNullOrderBySendAtAsc(memberId);
		return rows.stream().map(ScheduledMessageResponse::from).toList();
	}

	/** Only a message that has not gone out yet can be taken back. */
	@Transactional
	public void cancel(UUID id) {
		if (repository.deletePending(id) == 0) {
			throw new NotFoundException("Zamanlanmış mesaj bulunamadı ya da gönderildi.");
		}
	}

	@Scheduled(fixedDelayString = "${app.scheduled-messages.poll-ms:60000}", initialDelayString = "${app.scheduled-messages.initial-delay-ms:30000}")
	public void runScheduled() {
		sendDue();
	}

	/**
	 * Each due message in its own transaction: claimed (sent_at set only if still empty) and sent together, so one that
	 * fails is rolled back and tried again next minute, and a second runner can never send the same one twice.
	 *
	 * @return how many went out
	 */
	public int sendDue() {
		Instant now = Instant.now(clock);
		int sent = 0;
		for (UUID id : repository.findDueIds(now)) {
			try {
				Boolean done = transaction.execute(status -> {
					if (repository.claim(id, now) == 0) {
						return false;
					}
					ScheduledMessage message = repository.findById(id).orElseThrow();
					Member member = message.getMember();
					messageService.sendAsCoach(member.getId(), message.getBody());
					return true;
				});
				if (Boolean.TRUE.equals(done)) {
					sent++;
				}
			} catch (RuntimeException e) {
				log.warn("Zamanlanmış mesaj {} gönderilemedi, bir dakika sonra yeniden denenecek: {}", id, e.getMessage());
			}
		}
		return sent;
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}
}
