package com.s2000coaching.analytics;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The public page reports a visit; the coach reads the totals (behind the session gate in {@code WebConfig}). */
@RestController
public class AnalyticsController {

	private final AnalyticsService service;

	public AnalyticsController(AnalyticsService service) {
		this.service = service;
	}

	/** Always 204: whether the measurement was kept or ignored is none of the caller's business. */
	@PostMapping("/api/analytics/collect")
	public ResponseEntity<Void> collect(@Valid @RequestBody CollectRequest request, HttpServletRequest http) {
		service.collect(request, VisitSourceRecorder.addressOf(http), http.getHeader(HttpHeaders.USER_AGENT));
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/api/admin/analytics")
	public AnalyticsSummary summary(@RequestParam(defaultValue = "30") int days) {
		return service.summary(days);
	}

	@GetMapping("/api/admin/analytics/people")
	public List<AcquisitionRow> people(@RequestParam(defaultValue = "50") int limit) {
		return service.recentAcquisitions(limit);
	}
}
