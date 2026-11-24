package com.s2000coaching.service;

import com.s2000coaching.domain.SiteSetting;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.MessageRepository;
import com.s2000coaching.repository.SiteSettingRepository;
import java.time.Clock;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The coach's welcome, written once and sent by itself: when a student's account becomes active, the text arrives in
 * their thread as a message from the coach ("{ad}" becomes their name), with the usual notification. Only into an
 * empty thread, so nobody is welcomed twice and a conversation already under way is not interrupted. Empty text: off.
 */
@Service
public class WelcomeMessageService {

	private static final Logger log = LoggerFactory.getLogger(WelcomeMessageService.class);
	static final String KEY = "message.welcome";
	static final int MAX_LENGTH = 2000;

	private final SiteSettingRepository settings;
	private final MessageRepository messages;
	private final MessageService messageService;
	private final TransactionTemplate separately;
	private final Clock clock;

	public WelcomeMessageService(SiteSettingRepository settings, MessageRepository messages, MessageService messageService,
			PlatformTransactionManager transactionManager, Clock clock) {
		this.settings = settings;
		this.messages = messages;
		this.messageService = messageService;
		this.separately = new TransactionTemplate(transactionManager);
		this.separately.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public String text() {
		return settings.findById(KEY).map(SiteSetting::getValue).orElse("");
	}

	/** Blank turns it off. */
	@Transactional
	public String update(String text) {
		String value = text == null ? "" : text.trim();
		if (value.length() > MAX_LENGTH) {
			throw new BadRequestException("Hoş geldin mesajı en fazla " + MAX_LENGTH + " karakter olabilir.");
		}
		if (value.isEmpty()) {
			settings.deleteById(KEY);
		} else {
			settings.save(new SiteSetting(KEY, value, Instant.now(clock)));
		}
		return value;
	}

	/**
	 * After the activation is saved, in a transaction of its own: whatever happens here (no text, a thread already
	 * started, a failure) leaves the activation and the student's request exactly as they were.
	 */
	@TransactionalEventListener
	public void onActivated(MemberActivated event) {
		try {
			separately.executeWithoutResult(status -> welcome(event.memberId()));
		} catch (RuntimeException e) {
			log.warn("Hoş geldin mesajı gönderilemedi: {}", e.getMessage());
		}
	}

	/** @return whether the welcome went out */
	boolean welcome(java.util.UUID memberId) {
		String text = text();
		if (text.isBlank() || messages.countByMemberId(memberId) > 0) {
			return false;
		}
		messageService.sendAsCoach(memberId, text);
		return true;
	}
}
