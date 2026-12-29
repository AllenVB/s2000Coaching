package com.s2000coaching.mail;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.VerificationPurpose;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

/** Sends one-time codes over the configured SMTP server. */
public class SmtpVerificationMailSender implements VerificationMailSender {

	private static final Logger log = LoggerFactory.getLogger(SmtpVerificationMailSender.class);

	private final JavaMailSender mailSender;
	private final String from;
	private final Duration codeTtl;
	private final String publicUrl;

	public SmtpVerificationMailSender(JavaMailSender mailSender, String from, Duration codeTtl, String publicUrl) {
		this.mailSender = mailSender;
		this.from = from;
		this.codeTtl = codeTtl;
		this.publicUrl = publicUrl;
	}

	@Override
	public MailDelivery sendVerificationCode(Member member, String code, VerificationPurpose purpose) {
		SimpleMailMessage message = new SimpleMailMessage();
		message.setFrom(from);
		message.setTo(member.getEmail());
		message.setSubject(subjectFor(purpose));
		message.setText(bodyFor(member, code, purpose));

		try {
			mailSender.send(message);
			return MailDelivery.SENT;
		}
		catch (MailException ex) {
			// The code is already persisted, so a failed send is recoverable: the admin can
			// trigger a resend. Throwing would turn it into a 500 and hide the created member
			// from the UI, so the failure is returned and the coach is told.
			log.error("{} kodu {} adresine gönderilemedi", purpose, member.getEmail(), ex);
			return MailDelivery.FAILED;
		}
	}

	private String subjectFor(VerificationPurpose purpose) {
		return purpose == VerificationPurpose.REGISTRATION
				? "Süleyman Emre ARLI — Üyelik onay kodun"
				: "Süleyman Emre ARLI — Giriş kodun";
	}

	private String bodyFor(Member member, String code, VerificationPurpose purpose) {
		String intro = purpose == VerificationPurpose.REGISTRATION
				? "Üyeliğin oluşturuldu. Üyeliğini tamamlamak için aşağıdaki onay kodunu kullan:"
				: "Süleyman Emre ARLI üye alanına giriş yapmak için aşağıdaki kodu kullan:";

		return """
				Merhaba %s,

				%s

				    %s

				Kod %d dakika boyunca geçerlidir.

				Telefonundaysan bu bağlantı KoçHub uygulamasını kod yazılmış olarak açar:
				%s

				Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.

				Süleyman Emre ARLI
				""".formatted(member.getFullName(), intro, code, codeTtl.toMinutes(), appLink(member, code, purpose));
	}

	/**
	 * The site's page that opens the phone app on the right step with the address and the code filled in. They travel
	 * after the {@code #}, which a browser never sends to a server, so the code reaches no log. A new member without a
	 * password (the coach opened the account) picks one with the code; one who signed up only confirms the address.
	 */
	private String appLink(Member member, String code, VerificationPurpose purpose) {
		boolean confirmsOnly = purpose == VerificationPurpose.REGISTRATION && member.hasPassword();
		return publicUrl + "/uygulama#adim=" + (confirmsOnly ? "onay" : "sifre")
				+ "&kod=" + code
				+ "&eposta=" + URLEncoder.encode(member.getEmail(), StandardCharsets.UTF_8);
	}
}
