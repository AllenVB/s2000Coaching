package com.s2000coaching.web.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.s2000coaching.domain.MemberGender;
import com.s2000coaching.validation.StrongPassword;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Self-service sign-up. The password is capped at 64 characters because bcrypt only reads the
 * first 72 bytes: a longer one would be accepted and silently cut short.
 *
 * <p>KVKK (and the Board's principle decision 2026/347): the privacy notice is information, shown next to the form,
 * and is never "accepted". {@code acceptedTerms} is the terms of use, a contract. The health-data consent is a
 * choice of its own ({@code healthDataConsent}), not a condition of the account: height and weight are health data,
 * so they are only sent with it, and an account opens without them.
 */
public record RegisterMemberRequest(
		@NotBlank @Email @Size(max = 255) String email,
		@NotBlank @StrongPassword String password,
		@NotBlank @Size(max = 80) String firstName,
		@NotBlank @Size(max = 80) String lastName,
		@NotNull @Min(14) @Max(100) Integer age,
		@NotNull MemberGender gender,
		@Min(100) @Max(250) Integer heightCm,
		@DecimalMin("30.0") @DecimalMax("300.0") BigDecimal weightKg,
		@NotBlank @Size(max = 5000) String sportsBackground,
		@AssertTrue(message = "Kullanım koşullarını onaylamadan hesap oluşturulamaz.") boolean acceptedTerms,
		boolean healthDataConsent) {

	/** Height and weight only come with the health-data consent. */
	@JsonIgnore
	@AssertTrue(message = "Boy ve kilo sağlık verisidir; yalnızca sağlık verisi açık rızasıyla gönderilebilir.")
	public boolean isHealthDataConsented() {
		return healthDataConsent || (heightCm == null && weightKg == null);
	}

	/** A password must never reach a log line, whoever logs the request. */
	@Override
	public String toString() {
		return "RegisterMemberRequest[email=" + email + ", password=***]";
	}
}
