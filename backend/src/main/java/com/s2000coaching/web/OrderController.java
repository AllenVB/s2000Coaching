package com.s2000coaching.web;

import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.OrderService;
import com.s2000coaching.web.dto.CreateOrderRequest;
import com.s2000coaching.web.dto.OrderResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class OrderController {

	private final OrderService orderService;
	private final MemberAuthService memberAuthService;

	public OrderController(OrderService orderService, MemberAuthService memberAuthService) {
		this.orderService = orderService;
		this.memberAuthService = memberAuthService;
	}

	/**
	 * Buying needs an account. The order is tied to the signed-in member rather than to whatever
	 * address the form carried, so a purchase always has an owner who can be let into their
	 * programme afterwards; without a session this answers 401 and the page sends them to sign up.
	 */
	@PostMapping("/api/orders")
	public ResponseEntity<OrderResponse> createOrder(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@Valid @RequestBody CreateOrderRequest request, HttpServletRequest http) {
		Member member = memberAuthService.requireMember(authorization);
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(orderService.createOrder(member, request, clientIp(http)));
	}

	@GetMapping("/api/orders/{orderNumber}")
	public OrderResponse getOrder(@PathVariable String orderNumber) {
		return orderService.getByOrderNumber(orderNumber);
	}

	/**
	 * The buyer's address, for the card provider's fraud checks. Behind a reverse proxy the real
	 * client is the first entry of X-Forwarded-For; otherwise it is the connection's own address.
	 * Informational only — nothing here is a security decision.
	 */
	private static String clientIp(HttpServletRequest http) {
		String forwarded = http.getHeader("X-Forwarded-For");
		if (forwarded != null && !forwarded.isBlank()) {
			return forwarded.split(",")[0].trim();
		}
		return http.getRemoteAddr();
	}
}
