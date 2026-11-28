package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "customer_order")
public class Order {

	@Id
	private UUID id;

	@Column(name = "order_number", nullable = false, unique = true)
	private String orderNumber;

	@ManyToOne
	@JoinColumn(name = "package_id", nullable = false)
	private CoachingPackage coachingPackage;

	@Column(name = "customer_name", nullable = false)
	private String customerName;

	@Column(nullable = false)
	private String email;

	@Column(nullable = false)
	private String phone;

	@Column(name = "city_age")
	private String cityAge;

	@Column(name = "price_minor", nullable = false)
	private long priceMinor;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false)
	private OrderStatus status;

	@Column(name = "coupon_code", length = 40)
	private String couponCode;

	@Column(name = "kvkk_consent", nullable = false)
	private boolean kvkkConsent;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	/**
	 * The buyer approved, apart from the contract, that the coaching starts before the 14-day withdrawal period ends
	 * (Mesafeli Sözleşmeler Yönetmeliği m. 15/1-h). False for orders from before this was asked.
	 */
	@Column(name = "immediate_start_consent", nullable = false)
	private boolean immediateStartConsent;

	@Enumerated(EnumType.STRING)
	@Column(name = "payment_method", nullable = false, length = 20)
	private PaymentMethod paymentMethod = PaymentMethod.MOCK;

	/** When the money was confirmed received; null until then. */
	@Column(name = "paid_at")
	private Instant paidAt;

	/** The provider's token or the bank-transfer reference, whichever applies. */
	@Column(name = "payment_reference", length = 200)
	private String paymentReference;

	/**
	 * The member this order belongs to, once one exists for the buyer's e-mail. Null for an
	 * order whose buyer has not been turned into a member yet, which is what the management
	 * page's "üyeye dönüştür" action is for.
	 */
	@ManyToOne
	@JoinColumn(name = "member_id")
	private Member member;

	protected Order() {
	}

	public Order(UUID id, String orderNumber, CoachingPackage coachingPackage, String customerName, String email,
			String phone, String cityAge, long priceMinor, OrderStatus status, boolean kvkkConsent,
			Instant createdAt) {
		this.id = id;
		this.orderNumber = orderNumber;
		this.coachingPackage = coachingPackage;
		this.customerName = customerName;
		this.email = email;
		this.phone = phone;
		this.cityAge = cityAge;
		this.priceMinor = priceMinor;
		this.status = status;
		this.kvkkConsent = kvkkConsent;
		this.createdAt = createdAt;
	}

	public boolean isImmediateStartConsent() {
		return immediateStartConsent;
	}

	public void setImmediateStartConsent(boolean immediateStartConsent) {
		this.immediateStartConsent = immediateStartConsent;
	}

	public UUID getId() {
		return id;
	}

	public String getOrderNumber() {
		return orderNumber;
	}

	public CoachingPackage getCoachingPackage() {
		return coachingPackage;
	}

	public String getCustomerName() {
		return customerName;
	}

	public String getEmail() {
		return email;
	}

	public String getPhone() {
		return phone;
	}

	public String getCityAge() {
		return cityAge;
	}

	public long getPriceMinor() {
		return priceMinor;
	}

	public String getCouponCode() {
		return couponCode;
	}

	public void setCouponCode(String couponCode) {
		this.couponCode = couponCode;
	}

	public OrderStatus getStatus() {
		return status;
	}

	public void setStatus(OrderStatus status) {
		this.status = status;
	}

	public boolean isKvkkConsent() {
		return kvkkConsent;
	}

	public Member getMember() {
		return member;
	}

	public void setMember(Member member) {
		this.member = member;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public PaymentMethod getPaymentMethod() {
		return paymentMethod;
	}

	public void setPaymentMethod(PaymentMethod paymentMethod) {
		this.paymentMethod = paymentMethod;
	}

	public Instant getPaidAt() {
		return paidAt;
	}

	public String getPaymentReference() {
		return paymentReference;
	}

	public void setPaymentReference(String paymentReference) {
		this.paymentReference = paymentReference;
	}

	/** Records that the money arrived. */
	public void markPaid(Instant at) {
		this.status = OrderStatus.PAID;
		this.paidAt = at;
	}
}
