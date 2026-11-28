package com.s2000coaching.service;

import com.s2000coaching.domain.CoachingPackage;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.Order;
import com.s2000coaching.domain.OrderStatus;
import com.s2000coaching.domain.PaymentMethod;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.payment.BankDetails;
import com.s2000coaching.payment.PaymentContext;
import com.s2000coaching.payment.PaymentGateway;
import com.s2000coaching.payment.PaymentInitiation;
import com.s2000coaching.payment.PaymentMethods;
import com.s2000coaching.repository.OrderRepository;
import com.s2000coaching.web.dto.CreateOrderRequest;
import com.s2000coaching.web.dto.OrderResponse;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

	private static final String ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
	private static final SecureRandom RANDOM = new SecureRandom();

	private final OrderRepository orderRepository;
	private final PackageService packageService;
	private final PaymentMethods paymentMethods;
	private final CouponService couponService;
	private final CoachNotifier coachNotifier;

	private final OrderConfirmationMail confirmationMail;

	public OrderService(OrderRepository orderRepository, PackageService packageService,
			PaymentMethods paymentMethods, CouponService couponService, CoachNotifier coachNotifier,
			OrderConfirmationMail confirmationMail) {
		this.confirmationMail = confirmationMail;
		this.coachNotifier = coachNotifier;
		this.couponService = couponService;
		this.orderRepository = orderRepository;
		this.packageService = packageService;
		this.paymentMethods = paymentMethods;
	}

	@Transactional
	public OrderResponse createOrder(Member buyer, CreateOrderRequest request, String clientIp) {
		CoachingPackage coachingPackage = packageService.getActiveOrThrow(request.packageId());

		// A code takes its use in this same transaction: if the order fails below, the use is rolled back with it.
		var coupon = request.couponCode() == null || request.couponCode().isBlank()
				? null
				: couponService.redeem(request.couponCode());
		long price = coupon == null
				? coachingPackage.getPriceMinor()
				: CouponService.discounted(coachingPackage.getPriceMinor(), coupon.getPercentOff());

		Order order = new Order(
				UUID.randomUUID(),
				generateOrderNumber(),
				coachingPackage,
				request.customerName(),
				request.email(),
				request.phone(),
				request.cityAge(),
				price,
				OrderStatus.PENDING,
				request.kvkkConsent(),
				Instant.now());

		// The buyer is known from their session, so the order has an owner from the start instead
		// of being matched to a member by e-mail later on.
		order.setMember(buyer);
		order.setImmediateStartConsent(request.immediateStartConsent());

		if (coupon != null) {
			order.setCouponCode(coupon.getCode());
		}

		// Resolved before anything is saved: an unavailable method must not leave an order behind.
		PaymentGateway gateway = paymentMethods.resolve(request.paymentMethod());
		PaymentInitiation initiation = gateway.initiate(order, new PaymentContext(clientIp));
		order.setPaymentMethod(gateway.method());
		order.setStatus(initiation.status());
		order.setPaymentReference(initiation.reference());

		Order saved = orderRepository.save(order);
		// The buyer's copy of the contract and of what they approved (sent once the order is committed).
		confirmationMail.sendAfterCommit(saved);
		// A card payment rings when it is paid (IyzicoCallbackService); a transfer has to be checked by hand, so now.
		if (saved.getStatus() == OrderStatus.AWAITING_TRANSFER) {
			coachNotifier.transferAwaiting(saved.getCustomerName(), coachingPackage.getName());
		}
		return respond(saved, initiation.redirectUrl());
	}

	@Transactional(readOnly = true)
	public OrderResponse getByOrderNumber(String orderNumber) {
		Order order = orderRepository.findByOrderNumber(orderNumber)
				.orElseThrow(() -> new NotFoundException("Sipariş bulunamadı: " + orderNumber));
		return respond(order, null);
	}

	private OrderResponse respond(Order order, String redirectUrl) {
		BankDetails bank = order.getPaymentMethod() == PaymentMethod.IBAN
				? paymentMethods.bankDetails(order.getOrderNumber())
				: null;
		return OrderResponse.from(order, redirectUrl, bank);
	}

	private String generateOrderNumber() {
		StringBuilder sb = new StringBuilder("S2K-");
		for (int i = 0; i < 8; i++) {
			sb.append(ORDER_NUMBER_ALPHABET.charAt(RANDOM.nextInt(ORDER_NUMBER_ALPHABET.length())));
		}
		return sb.toString();
	}
}
