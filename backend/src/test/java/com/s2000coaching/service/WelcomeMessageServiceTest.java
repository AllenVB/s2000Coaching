package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.SiteSetting;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.MessageRepository;
import com.s2000coaching.repository.SiteSettingRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

class WelcomeMessageServiceTest {

	private final SiteSettingRepository settings = mock(SiteSettingRepository.class);
	private final MessageRepository messages = mock(MessageRepository.class);
	private final MessageService messageService = mock(MessageService.class);
	private final PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
	private final WelcomeMessageService service;
	private final UUID memberId = UUID.randomUUID();

	WelcomeMessageServiceTest() {
		when(transactions.getTransaction(any())).thenReturn(mock(TransactionStatus.class));
		service = new WelcomeMessageService(settings, messages, messageService, transactions,
				Clock.fixed(Instant.parse("2026-11-24T09:00:00Z"), ZoneOffset.UTC));
	}

	private void text(String value) {
		when(settings.findById(WelcomeMessageService.KEY))
				.thenReturn(Optional.of(new SiteSetting(WelcomeMessageService.KEY, value, Instant.now())));
	}

	@Test
	void welcomesANewStudentIntoAnEmptyThread() {
		text("Merhaba {ad}, hoş geldin!");
		when(messages.countByMemberId(memberId)).thenReturn(0L);
		service.onActivated(new MemberActivated(memberId));
		verify(messageService).sendAsCoach(memberId, "Merhaba {ad}, hoş geldin!");
	}

	@Test
	void staysQuietWithoutTextOrWhenTheThreadHasStarted() {
		when(settings.findById(WelcomeMessageService.KEY)).thenReturn(Optional.empty());
		assertThat(service.welcome(memberId)).isFalse();

		text("Merhaba {ad}");
		when(messages.countByMemberId(memberId)).thenReturn(3L);
		assertThat(service.welcome(memberId)).isFalse();
		verify(messageService, never()).sendAsCoach(any(), anyString());
	}

	@Test
	void aFailureNeverReachesTheStudentsRequest() {
		text("Merhaba {ad}");
		when(messages.countByMemberId(memberId)).thenReturn(0L);
		doThrow(new IllegalStateException("db")).when(messageService).sendAsCoach(memberId, "Merhaba {ad}");
		service.onActivated(new MemberActivated(memberId));
		verify(transactions).rollback(any());
	}

	@Test
	void savesTrimmedTextAndBlankTurnsItOff() {
		assertThat(service.update("  Hoş geldin {ad}  ")).isEqualTo("Hoş geldin {ad}");
		verify(settings).save(any(SiteSetting.class));
		assertThat(service.update("   ")).isEmpty();
		verify(settings).deleteById(WelcomeMessageService.KEY);
		assertThatThrownBy(() -> service.update("x".repeat(2001))).isInstanceOf(BadRequestException.class);
	}
}
