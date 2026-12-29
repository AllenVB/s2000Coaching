package com.s2000coaching.web;

import com.s2000coaching.service.CoachOverviewService;
import com.s2000coaching.web.dto.MemberOverviewResponse;
import com.s2000coaching.web.dto.StrengthReportResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The whole roster at a glance. Behind the coach session gate in {@code WebConfig}. */
@RestController
public class AdminOverviewController {

	private final CoachOverviewService service;

	public AdminOverviewController(CoachOverviewService service) {
		this.service = service;
	}

	@GetMapping("/api/admin/member-overview")
	public List<MemberOverviewResponse> members() {
		return service.members();
	}

	/** @param days the last this many days against the same number before them */
	@GetMapping("/api/admin/reports/strength")
	public StrengthReportResponse strength(@RequestParam(defaultValue = "28") int days) {
		return service.strength(days);
	}
}
