package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MemberDataExportService;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

/** "Verilerimi indir": the member's own data as one ZIP file. */
@RestController
public class MemberDataExportController {

	private final MemberDataExportService exportService;
	private final MemberAuthService memberAuthService;
	private final Clock clock;

	public MemberDataExportController(MemberDataExportService exportService, MemberAuthService memberAuthService,
			Clock clock) {
		this.exportService = exportService;
		this.memberAuthService = memberAuthService;
		this.clock = clock;
	}

	@GetMapping("/api/member/me/export")
	public ResponseEntity<StreamingResponseBody> export(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		exportService.checkAllowed(member);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType("application/zip"))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						"attachment; filename=\"verilerim-" + LocalDate.now(clock) + ".zip\"")
				.header(HttpHeaders.CACHE_CONTROL, "no-store")
				.body(out -> exportService.write(member, out));
	}
}
