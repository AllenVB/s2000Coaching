package com.s2000coaching.analytics;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * What the page tells the server about a visit. {@code entry} is true on the first page of a visit (it carries the
 * referrer and campaign tags); later pages and the buying steps leave them out.
 */
public record CollectRequest(
		@NotBlank @Size(max = 24) String event,
		@NotBlank @Size(max = 300) String path,
		@Size(max = 400) String referrer,
		@Size(max = 120) String utmSource,
		@Size(max = 120) String utmMedium,
		@Size(max = 120) String utmCampaign,
		Boolean entry) {
}
