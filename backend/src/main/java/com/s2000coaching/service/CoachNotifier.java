package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import jakarta.annotation.PreDestroy;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Tells the coach, on their phone or computer, that a student did something that waits for them. Sent after the
 * student's change is saved (never for one that is rolled back) and off the student's request, so a slow push service
 * never slows the student down. Best effort: a failure is logged and forgotten; the panel shows everything anyway.
 *
 * <p>The notification names the student and what happened, never what they wrote or measured: it shows on a lock
 * screen.
 */
@Component
public class CoachNotifier {

	private static final Logger log = LoggerFactory.getLogger(CoachNotifier.class);
	private static final String TAP = "Görmek için dokun.";

	private final CoachPushService push;
	private final ExecutorService sender = Executors.newSingleThreadExecutor(runnable -> {
		Thread thread = new Thread(runnable, "coach-push");
		thread.setDaemon(true);
		return thread;
	});

	public CoachNotifier(CoachPushService push) {
		this.push = push;
	}

	public void newMessage(Member member) {
		alert("Yeni mesaj: " + member.getFullName(), "/yonetim/mesajlar?uye=" + member.getId());
	}

	public void formCheck(Member member) {
		alert("Form videosu: " + member.getFullName(), "/yonetim/ogrenciler/" + member.getId() + "/form-kontrol");
	}

	public void checkIn(Member member) {
		alert("Haftalık takip: " + member.getFullName(), "/yonetim/ogrenciler/" + member.getId() + "/haftalik");
	}

	public void appointmentBooked(Member member, String when) {
		alert("Randevu alındı: " + member.getFullName() + " · " + when, "/yonetim/randevular");
	}

	public void appointmentCancelled(Member member, String when) {
		alert("Randevu iptal: " + member.getFullName() + " · " + when, "/yonetim/randevular");
	}

	public void appointmentSoon(Member member, String at) {
		alert("Görüşme yaklaşıyor: " + member.getFullName() + " · " + at, "/yonetim/randevular");
	}

	/** A visitor asked for the free assessment: the sooner the call, the likelier the sale. */
	public void newLead(String fullName) {
		alert("Yeni başvuru: " + fullName, "/yonetim/satis");
	}

	public void transferAwaiting(String customerName, String packageName) {
		alert("Havale bekleniyor: " + customerName + " · " + packageName, "/yonetim/satis?bolum=siparisler");
	}

	public void cardSale(String customerName, String packageName) {
		alert("Yeni satış: " + customerName + " · " + packageName, "/yonetim/satis?bolum=siparisler");
	}

	public void deletionRequested(Member member) {
		alert("Hesap silme talebi: " + member.getFullName(), "/yonetim/ogrenciler/" + member.getId());
	}

	/** The coach deletes the health records kept so far; the member has no other way to have them deleted. */
	public void healthConsentWithdrawn(Member member) {
		alert("Sağlık verisi rızası geri alındı: " + member.getFullName() + " · kayıtlı sağlık verilerini sil",
				"/yonetim/ogrenciler/" + member.getId());
	}

	void alert(String title, String url) {
		Runnable send = () -> sender.execute(() -> {
			try {
				push.sendToAll(title, TAP, url);
			} catch (RuntimeException e) {
				log.warn("Koç bildirimi gönderilemedi: {}", e.getMessage());
			}
		});
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					send.run();
				}
			});
		} else {
			send.run();
		}
	}

	@PreDestroy
	void stop() {
		sender.shutdown();
	}
}
