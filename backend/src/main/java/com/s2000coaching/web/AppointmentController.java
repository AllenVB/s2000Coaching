package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.AppointmentService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.AppointmentDtos.CoachSlot;
import com.s2000coaching.web.dto.AppointmentDtos.CreateSlots;
import com.s2000coaching.web.dto.AppointmentDtos.MemberView;
import com.s2000coaching.web.dto.AppointmentDtos.MyBooking;
import com.s2000coaching.web.dto.AppointmentDtos.SetLink;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Appointments: the coach opens times and says where to meet; the student books and cancels. */
@RestController
public class AppointmentController {

	private final AppointmentService appointmentService;
	private final MemberAuthService memberAuthService;

	public AppointmentController(AppointmentService appointmentService, MemberAuthService memberAuthService) {
		this.appointmentService = appointmentService;
		this.memberAuthService = memberAuthService;
	}

	@PostMapping("/api/admin/appointments")
	public List<CoachSlot> open(@Valid @RequestBody CreateSlots request) {
		return appointmentService.open(request.startsAt(), request.durationMinutes());
	}

	@GetMapping("/api/admin/appointments")
	public List<CoachSlot> upcoming() {
		return appointmentService.upcoming();
	}

	@PutMapping("/api/admin/appointments/{id}/link")
	public CoachSlot setLink(@PathVariable UUID id, @Valid @RequestBody SetLink request) {
		return appointmentService.setLink(id, request.meetingLink());
	}

	@DeleteMapping("/api/admin/appointments/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void remove(@PathVariable UUID id) {
		appointmentService.remove(id);
	}

	@GetMapping("/api/member/appointments")
	public MemberView mine(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		return appointmentService.viewFor(memberAuthService.requireMember(authorization));
	}

	@PostMapping("/api/member/appointments/{id}/booking")
	public MyBooking book(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@PathVariable UUID id) {
		Member member = memberAuthService.requireMember(authorization);
		return appointmentService.book(member, id);
	}

	@DeleteMapping("/api/member/appointments/{id}/booking")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void cancel(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@PathVariable UUID id) {
		appointmentService.cancel(memberAuthService.requireMember(authorization), id);
	}
}
