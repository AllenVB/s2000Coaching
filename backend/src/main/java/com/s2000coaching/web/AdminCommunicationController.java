package com.s2000coaching.web;

import com.s2000coaching.service.CommunicationMetrics;
import com.s2000coaching.service.CommunicationMetricsService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** The panel's "İletişim" card. */
@RestController
public class AdminCommunicationController {

	private final CommunicationMetricsService metricsService;

	public AdminCommunicationController(CommunicationMetricsService metricsService) {
		this.metricsService = metricsService;
	}

	@GetMapping("/api/admin/communication/metrics")
	public CommunicationMetrics.Result metrics() {
		return metricsService.load();
	}
}
