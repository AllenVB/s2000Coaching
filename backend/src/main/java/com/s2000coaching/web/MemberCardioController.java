package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.CardioPlanService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.CardioPlanDtos;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** The member's active cardio plan, read-only. */
@RestController
public class MemberCardioController {

	private final CardioPlanService service;
	private final MemberAuthService memberAuthService;

	public MemberCardioController(CardioPlanService service, MemberAuthService memberAuthService) {
		this.service = service;
		this.memberAuthService = memberAuthService;
	}

	/** 204 when the coach has not assigned a cardio plan yet. */
	@GetMapping("/api/member/cardio-plan")
	public ResponseEntity<CardioPlanDtos.Plan> active(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		return service.findActivePlan(member.getId()).map(ResponseEntity::ok)
				.orElseGet(() -> ResponseEntity.noContent().build());
	}
}
