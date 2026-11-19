package com.s2000coaching.service;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class CoachNotifierTest {

	private final CoachPushService push = mock(CoachPushService.class);
	private final CoachNotifier notifier = new CoachNotifier(push);
	private final Member ayse = new Member(UUID.randomUUID(), "a@example.com", "Ayşe Yılmaz", "+905551112233", 168,
			new BigDecimal("62"), null, MemberStatus.ACTIVE, Instant.now());

	@Test
	void namesTheStudentAndTheEventButNeverWhatTheyWrote() {
		notifier.newMessage(ayse);
		verify(push, timeout(2000)).sendToAll("Yeni mesaj: Ayşe Yılmaz", "Görmek için dokun.",
				"/yonetim/mesajlar?uye=" + ayse.getId());
	}

	@Test
	void waitsForTheStudentsChangeToBeSavedAndSkipsARollback() {
		TransactionSynchronizationManager.initSynchronization();
		try {
			notifier.checkIn(ayse);
			notifier.formCheck(ayse);
			var registered = TransactionSynchronizationManager.getSynchronizations();
			verify(push, never()).sendToAll(anyString(), anyString(), anyString());
			// The first one commits, the second is rolled back.
			registered.get(0).afterCommit();
			registered.get(1).afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK);
		} finally {
			TransactionSynchronizationManager.clearSynchronization();
		}
		verify(push, timeout(2000)).sendToAll(eq("Haftalık takip: Ayşe Yılmaz"), anyString(), anyString());
		verify(push, never()).sendToAll(eq("Form videosu: Ayşe Yılmaz"), anyString(), anyString());
	}

	@Test
	void aFailingPushServiceDoesNotStopTheNextOne() {
		when(push.sendToAll(eq("Hesap silme talebi: Ayşe Yılmaz"), anyString(), anyString()))
				.thenThrow(new IllegalStateException("down"));
		notifier.deletionRequested(ayse);
		notifier.appointmentBooked(ayse, "20.11 14:20");
		verify(push, timeout(2000)).sendToAll(eq("Randevu alındı: Ayşe Yılmaz · 20.11 14:20"), anyString(),
				eq("/yonetim/randevular"));
	}
}
