package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.CoachingPackage;
import com.s2000coaching.domain.Order;
import com.s2000coaching.domain.OrderStatus;
import com.s2000coaching.domain.PackageCategory;
import com.s2000coaching.domain.PaymentMethod;
import com.s2000coaching.mail.NotificationMailSender;
import com.s2000coaching.web.dto.LegalDocumentResponse;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class OrderConfirmationMailTest {

	@Mock
	private NotificationMailSender mailSender;
	@Mock
	private SiteSettingsService siteSettings;

	private Order order(boolean immediateStart) {
		var pack = new CoachingPackage(UUID.randomUUID(), "kocluk-6-ay", PackageCategory.KOCLUK, "6 Aylık Koçluk", "t", 6,
				690000L, 890000L, null, true, 1, true);
		var order = new Order(UUID.randomUUID(), "S2K-ABCD1234", pack, "Ayşe Yılmaz", "ayse@example.com", "+905551112233",
				null, 552000L, OrderStatus.AWAITING_TRANSFER, true, Instant.parse("2026-11-28T09:30:00Z"));
		order.setPaymentMethod(PaymentMethod.IBAN);
		order.setCouponCode("YAZ20");
		order.setImmediateStartConsent(immediateStart);
		return order;
	}

	@Test
	void shouldCarryTheSummaryTheApprovalsAndThePublishedContract() {
		when(siteSettings.legalDocument("mesafeli-satis"))
				.thenReturn(new LegalDocumentResponse("mesafeli-satis", "Mesafeli Satış Sözleşmesi", "SÖZLEŞME METNİ", Instant.now()));
		var mail = new OrderConfirmationMail(mailSender, siteSettings, "https://s2000coaching.me/").compose(order(true));

		assertThat(mail.to()).isEqualTo("ayse@example.com");
		assertThat(mail.subject()).contains("S2K-ABCD1234");
		assertThat(mail.body())
				.contains("Tarih: 28.11.2026 12:30")
				.contains("6 Aylık Koçluk (6 ay)")
				.contains("5.520,00 TL (indirim kodu: YAZ20)")
				.contains("Havale / EFT")
				.contains("m. 15/1-h")
				.contains("https://s2000coaching.me/yasal/iade")
				.contains("SÖZLEŞME METNİ");
	}

	@Test
	void shouldLeaveOutWhatWasNotGivenOrNotPublished() {
		when(siteSettings.legalDocument("mesafeli-satis"))
				.thenReturn(new LegalDocumentResponse("mesafeli-satis", "Mesafeli Satış Sözleşmesi", null, null));
		var body = new OrderConfirmationMail(mailSender, siteSettings, "https://s2000coaching.me").compose(order(false)).body();

		assertThat(body).doesNotContain("15/1-h").doesNotContain("----").contains("/yasal/mesafeli-satis");
	}
}
