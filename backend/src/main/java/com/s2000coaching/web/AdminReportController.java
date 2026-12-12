package com.s2000coaching.web;

import com.s2000coaching.service.WeeklyReportService;
import com.s2000coaching.web.dto.WeeklyReportResponse;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The coach's weekly report of every active member. Behind the coach session gate in {@code WebConfig}. */
@RestController
public class AdminReportController {

	private final WeeklyReportService weeklyReportService;

	public AdminReportController(WeeklyReportService weeklyReportService) {
		this.weeklyReportService = weeklyReportService;
	}

	/** @param week any day of the wanted week; without it, the last finished week */
	@GetMapping("/api/admin/reports/weekly")
	public WeeklyReportResponse weekly(
			@RequestParam(name = "week", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week) {
		return weeklyReportService.forWeek(week);
	}
}
