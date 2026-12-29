package com.s2000coaching.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** What the app sends about an error. Longer than what is kept: the service cuts it, so a long stack is not refused. */
public record ReportClientErrorRequest(
		@NotBlank @Size(max = 5000) String message,
		@Size(max = 20000) String stack,
		@Size(max = 300) String screen,
		@NotBlank @Size(max = 20) String platform,
		@Size(max = 40) String appVersion,
		boolean fatal) {
}
