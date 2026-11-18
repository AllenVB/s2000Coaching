package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.DailyMoodService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.DailyMoodResponse;
import com.s2000coaching.web.dto.SaveDailyMoodRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** "Bugün nasılsın": the member's last 30 days and today's answer, and the coach's read of them. */
@RestController
public class DailyMoodController {

	private final DailyMoodService dailyMoodService;
	private final MemberAuthService memberAuthService;

	public DailyMoodController(DailyMoodService dailyMoodService, MemberAuthService memberAuthService) {
		this.dailyMoodService = dailyMoodService;
		this.memberAuthService = memberAuthService;
	}

	@GetMapping("/api/member/mood")
	public List<DailyMoodResponse> mine(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		return dailyMoodService.recent(member.getId());
	}

	@PutMapping("/api/member/mood/today")
	public DailyMoodResponse saveToday(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody SaveDailyMoodRequest request) {
		Member member = memberAuthService.requireMember(authorization);
		return dailyMoodService.saveToday(member, request);
	}

	@GetMapping("/api/admin/members/{memberId}/mood")
	public List<DailyMoodResponse> ofMember(@PathVariable UUID memberId) {
		return dailyMoodService.recentAsCoach(memberId);
	}
}
