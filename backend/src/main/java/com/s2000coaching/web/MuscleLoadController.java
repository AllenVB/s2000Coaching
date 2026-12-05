package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MuscleLoadService;
import com.s2000coaching.web.dto.MuscleLoadResponse;
import com.s2000coaching.web.dto.MuscleWeeksResponse;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The muscle map: which muscles the last days of training worked and how hard, for the member and the coach. */
@RestController
public class MuscleLoadController {

	private final MuscleLoadService muscleLoadService;
	private final MemberAuthService memberAuthService;

	public MuscleLoadController(MuscleLoadService muscleLoadService, MemberAuthService memberAuthService) {
		this.muscleLoadService = muscleLoadService;
		this.memberAuthService = memberAuthService;
	}

	@GetMapping("/api/member/muscle-load")
	public MuscleLoadResponse own(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestParam(defaultValue = "7") int days) {
		Member member = memberAuthService.requireMember(authorization);
		return muscleLoadService.forMember(member.getId(), days);
	}

	@GetMapping("/api/admin/members/{memberId}/muscle-load")
	public MuscleLoadResponse student(@PathVariable UUID memberId, @RequestParam(defaultValue = "7") int days) {
		return muscleLoadService.forStudent(memberId, days);
	}

	/** Week by week, Monday to Sunday, the current week last: how each muscle's load went. */
	@GetMapping("/api/member/muscle-load/weekly")
	public MuscleWeeksResponse ownWeeks(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestParam(defaultValue = "8") int weeks) {
		Member member = memberAuthService.requireMember(authorization);
		return muscleLoadService.weeksForMember(member.getId(), weeks);
	}

	@GetMapping("/api/admin/members/{memberId}/muscle-load/weekly")
	public MuscleWeeksResponse studentWeeks(@PathVariable UUID memberId, @RequestParam(defaultValue = "8") int weeks) {
		return muscleLoadService.weeksForStudent(memberId, weeks);
	}
}
