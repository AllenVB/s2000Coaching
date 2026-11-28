package com.s2000coaching.web.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record CreateOrderRequest(
		@NotBlank @Size(max = 160) String customerName,
		@NotBlank @Email @Size(max = 255) String email,
		@NotBlank @Size(max = 40) String phone,
		@Size(max = 120) String cityAge,
		@NotNull UUID packageId,
		/** That the distance-sales contract (with its pre-contract information) was accepted. */
		@AssertTrue(message = "Mesafeli Satış Sözleşmesi'ni kabul etmen gerekiyor.") boolean kvkkConsent,
		/** Null means the first available method. */
		com.s2000coaching.domain.PaymentMethod paymentMethod,
		/** Optional discount code; blank means none. */
		@Size(max = 40) String couponCode,
		/**
		 * The buyer's separate approval that the coaching starts as soon as the payment is confirmed, before the 14-day
		 * withdrawal period ends, knowing the right of withdrawal ends once it has started (Mesafeli Sözleşmeler
		 * Yönetmeliği m. 15/1-h). Kept on the order as the proof the regulation asks for.
		 */
		@AssertTrue(message = "Hizmetin hemen başlamasına onay vermen gerekiyor.") boolean immediateStartConsent) {

	/** The shape from before the immediate-start approval: kept for callers that state both approvals at once. */
	public CreateOrderRequest(String customerName, String email, String phone, String cityAge, UUID packageId,
			boolean consents, com.s2000coaching.domain.PaymentMethod paymentMethod, String couponCode) {
		this(customerName, email, phone, cityAge, packageId, consents, paymentMethod, couponCode, consents);
	}

	/** The shape from before discount codes existed. */
	public CreateOrderRequest(String customerName, String email, String phone, String cityAge, UUID packageId,
			boolean consents, com.s2000coaching.domain.PaymentMethod paymentMethod) {
		this(customerName, email, phone, cityAge, packageId, consents, paymentMethod, null, consents);
	}
}
