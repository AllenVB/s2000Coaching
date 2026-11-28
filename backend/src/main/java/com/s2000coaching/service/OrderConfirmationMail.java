package com.s2000coaching.service;

import com.s2000coaching.domain.Order;
import com.s2000coaching.domain.OrderStatus;
import com.s2000coaching.domain.PaymentMethod;
import com.s2000coaching.mail.NotificationMailSender;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * The e-mail a buyer gets right after ordering: the order summary, the approvals they gave at checkout and the
 * distance-sales contract as it read at that moment. The Mesafeli Sözleşmeler Yönetmeliği asks that the contract
 * reach the consumer on a durable medium; an e-mail they keep is one, and it is also the buyer's record of what they
 * agreed to (the order keeps the approvals too).
 *
 * <p>The text is composed inside the order's transaction (so it says exactly what was saved) and sent after it
 * commits, off the request thread: a slow mail server never holds up the checkout, and a rolled-back order mails
 * nothing.
 */
@Component
public class OrderConfirmationMail {

	private static final Logger log = LoggerFactory.getLogger(OrderConfirmationMail.class);
	private static final ZoneId ISTANBUL = ZoneId.of("Europe/Istanbul");
	private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("dd.MM.yyyy HH:mm", Locale.forLanguageTag("tr"));

	private final NotificationMailSender mailSender;
	private final SiteSettingsService siteSettings;
	private final String siteUrl;
	private final ExecutorService sender = Executors.newSingleThreadExecutor(runnable -> {
		Thread thread = new Thread(runnable, "order-mail");
		thread.setDaemon(true);
		return thread;
	});

	public OrderConfirmationMail(NotificationMailSender mailSender, SiteSettingsService siteSettings,
			@Value("${app.public-url}") String siteUrl) {
		this.mailSender = mailSender;
		this.siteSettings = siteSettings;
		this.siteUrl = siteUrl.replaceAll("/+$", "");
	}

	/** A subject and a body, ready to send. */
	public record Mail(String to, String subject, String body) {
	}

	/** Composes the mail for a just-saved order and sends it once the order is committed. */
	public void sendAfterCommit(Order order) {
		Mail mail = compose(order);
		AfterCommit.run(() -> sender.execute(() -> {
			try {
				if (!mailSender.send(mail.to(), mail.subject(), mail.body())) {
					log.warn("Sipariş e-postası gönderilemedi: {}", order.getOrderNumber());
				}
			} catch (RuntimeException e) {
				log.warn("Sipariş e-postası gönderilemedi: {}", order.getOrderNumber(), e);
			}
		}));
	}

	Mail compose(Order order) {
		var pack = order.getCoachingPackage();
		StringBuilder body = new StringBuilder();
		body.append("Merhaba ").append(order.getCustomerName()).append(",\n\n")
				.append("Siparişin alındı. Bu e-posta, sipariş özetinin ve Mesafeli Satış Sözleşmesi'nin senin için ")
				.append("saklanan kopyasıdır; lütfen sakla.\n\n")
				.append("SİPARİŞ ÖZETİ\n")
				.append("Sipariş numarası: ").append(order.getOrderNumber()).append('\n')
				.append("Tarih: ").append(WHEN.format(order.getCreatedAt().atZone(ISTANBUL))).append('\n')
				.append("Paket: ").append(pack.getName()).append(" (").append(pack.getDurationMonths()).append(" ay)\n")
				.append("Toplam (vergiler dahil): ").append(money(order.getPriceMinor()));
		if (order.getCouponCode() != null) {
			body.append(" (indirim kodu: ").append(order.getCouponCode()).append(')');
		}
		body.append('\n')
				.append("Ödeme yöntemi: ").append(method(order.getPaymentMethod())).append('\n')
				.append("Durum: ").append(status(order.getStatus())).append("\n\n")
				.append("VERDİĞİN ONAYLAR\n")
				.append("- Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi'ni okudum, kabul ediyorum. ")
				.append("KVKK Aydınlatma Metni'ni okudum.\n");
		if (order.isImmediateStartConsent()) {
			body.append("- Hizmetin 14 günlük cayma süresi dolmadan, ödememin onaylanmasıyla hemen başlamasını ")
					.append("istiyorum. Hizmet başladıktan sonra cayma hakkımın sona ereceğini biliyorum ")
					.append("(Mesafeli Sözleşmeler Yönetmeliği m. 15/1-h).\n");
		}
		body.append('\n')
				.append("İptal ve iade koşulları: ").append(siteUrl).append("/yasal/iade\n")
				.append("Sözleşmenin güncel hali: ").append(siteUrl).append("/yasal/mesafeli-satis\n");

		String contract = contractText();
		if (contract != null) {
			body.append("\n").append("-".repeat(40)).append("\n\n").append(contract.strip()).append('\n');
		}
		return new Mail(order.getEmail(), "Siparişin alındı — " + order.getOrderNumber(), body.toString());
	}

	/** The contract as published right now; null when the coach has not published one. */
	private String contractText() {
		try {
			String content = siteSettings.legalDocument("mesafeli-satis").content();
			return content == null || content.isBlank() ? null : content;
		} catch (RuntimeException e) {
			return null;
		}
	}

	static String money(long minor) {
		DecimalFormat format = new DecimalFormat("#,##0.00", DecimalFormatSymbols.getInstance(Locale.forLanguageTag("tr")));
		return format.format(BigDecimal.valueOf(minor, 2)) + " TL";
	}

	private static String method(PaymentMethod method) {
		return switch (method) {
			case IBAN -> "Havale / EFT";
			case IYZICO -> "Kart (iyzico)";
			case MOCK -> "Deneme ödemesi";
		};
	}

	private static String status(OrderStatus status) {
		return switch (status) {
			case AWAITING_TRANSFER -> "Havale / EFT bekleniyor. Ödemen onaylanınca üyeliğin başlar.";
			case PAID, MOCK_PAID -> "Ödendi.";
			default -> "Ödeme bekleniyor.";
		};
	}
}
