package com.s2000coaching.web;

import com.s2000coaching.analytics.VisitSourceRecorder;
import com.s2000coaching.config.ClientVersionInterceptor;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.MemberCodeVerificationRequest;
import com.s2000coaching.web.dto.MemberLoginRequest;
import com.s2000coaching.web.dto.RegisterMemberRequest;
import com.s2000coaching.web.dto.RegistrationResponse;
import com.s2000coaching.web.dto.ResetPasswordRequest;
import com.s2000coaching.web.dto.MemberEmailRequest;
import com.s2000coaching.web.dto.MemberSessionResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** Public sign-up and sign-in for the member page: password, or an e-mailed code. */
@RestController
public class MemberAuthController {

	private final MemberAuthService memberAuthService;
	private final VisitSourceRecorder sources;

	public MemberAuthController(MemberAuthService memberAuthService, VisitSourceRecorder sources) {
		this.memberAuthService = memberAuthService;
		this.sources = sources;
	}

	/**
	 * Mails a one-time code. Always answers 204, including for unknown addresses, so the
	 * endpoint cannot be used to find out who is a member.
	 */
	@PostMapping("/api/member/auth/request-code")
	public ResponseEntity<Void> requestCode(@Valid @RequestBody MemberEmailRequest request) {
		memberAuthService.requestCode(request.email());
		return ResponseEntity.noContent().build();
	}

	/** Exchanges a one-time code for a session; activates the account if it was still pending. */
	@PostMapping("/api/member/auth/verify-code")
	public MemberSessionResponse verifyCode(@Valid @RequestBody MemberCodeVerificationRequest request,
			@RequestHeader(value = ClientVersionInterceptor.HEADER, required = false) String appBuild) {
		return forClient(memberAuthService.verifyCode(request.email(), request.code()), appBuild);
	}

	/** Opens an account; see {@link MemberAuthService#register}. */
	@PostMapping("/api/member/auth/register")
	public ResponseEntity<RegistrationResponse> register(@Valid @RequestBody RegisterMemberRequest request,
			@RequestHeader(value = ClientVersionInterceptor.HEADER, required = false) String appBuild,
			HttpServletRequest http) {
		RegistrationResponse response = memberAuthService.register(request);
		if (response.session() != null) {
			response = new RegistrationResponse(response.verificationRequired(), forClient(response.session(), appBuild));
		}
		// Where a visitor came from is a question about the website. The app has no such answer, and must not have the
		// approximate city recorded: the stores would then count it as an app that collects location.
		if (!ClientVersionInterceptor.isPhoneApp(appBuild)) {
			sources.afterRegistration(request.email(), http);
		}
		return ResponseEntity.status(HttpStatus.CREATED).body(response);
	}

	@PostMapping("/api/member/auth/login")
	public MemberSessionResponse login(@Valid @RequestBody MemberLoginRequest request,
			@RequestHeader(value = ClientVersionInterceptor.HEADER, required = false) String appBuild) {
		return forClient(memberAuthService.login(request.email(), request.password()), appBuild);
	}

	/** Chooses a new password with the e-mailed code, and signs the member in. */
	@PostMapping("/api/member/auth/reset-password")
	public MemberSessionResponse resetPassword(@Valid @RequestBody ResetPasswordRequest request,
			@RequestHeader(value = ClientVersionInterceptor.HEADER, required = false) String appBuild) {
		return forClient(memberAuthService.resetPassword(request.email(), request.code(), request.newPassword()), appBuild);
	}

	/** A session opened in the phone app lives as long as the app is used; the website's keeps its fixed length. */
	private MemberSessionResponse forClient(MemberSessionResponse opened, String appBuild) {
		return ClientVersionInterceptor.isPhoneApp(appBuild) ? memberAuthService.keepOnPhone(opened) : opened;
	}

	@PostMapping("/api/member/auth/logout")
	public ResponseEntity<Void> logout(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		memberAuthService.logout(authorization);
		return ResponseEntity.noContent().build();
	}
}
