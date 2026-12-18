package com.s2000coaching.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "member")
public class Member {

	@Id
	private UUID id;

	/** Always stored lower-cased and trimmed — see {@code MemberService.normalizeEmail}. */
	@Column(nullable = false, unique = true)
	private String email;

	@Column(name = "full_name", nullable = false)
	private String fullName;

	@Column(nullable = false)
	private String phone;

	/**
	 * Height and weight are health data (KVKK m. 6): null until the member gives the health-data consent with them, and
	 * cleared again when that consent is withdrawn. Members who came before this rule keep theirs.
	 */
	@Column(name = "height_cm")
	private Integer heightCm;

	@Column(name = "weight_kg", precision = 5, scale = 2)
	private BigDecimal weightKg;

	@Column(name = "sports_background", nullable = false, columnDefinition = "text")
	private String sportsBackground;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 30)
	private MemberStatus status;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "verified_at")
	private Instant verifiedAt;

	/**
	 * When the member accepted that their health data (measurements and the notes attached to
	 * them) may be processed. KVKK treats this as special-category data, so nothing is written
	 * until this is set.
	 */
	@Column(name = "health_data_consent_at")
	private Instant healthDataConsentAt;

	/** Whether reminder e-mails (renewal, weekly check-in, measurement) are wanted. */
	@Column(name = "goal_weight_kg", precision = 5, scale = 1)
	private java.math.BigDecimal goalWeightKg;

	@Column(name = "goal_body_fat_percent", precision = 4, scale = 1)
	private java.math.BigDecimal goalBodyFatPercent;

	@Column(name = "reminders_enabled", nullable = false)
	private boolean remindersEnabled = true;

	/** bcrypt; null until the member sets one (coach-created members start without). */
	@Column(name = "password_hash", length = 100)
	private String passwordHash;

	@Enumerated(EnumType.STRING)
	@Column(length = 10)
	private MemberGender gender;

	private Integer age;

	/**
	 * The five-digit number that tells apart two people with the same name, shown as "#12345".
	 * Given once when the account is made and never changed, which is why the column is not
	 * updatable and nothing in the update requests carries it.
	 */
	@Column(name = "member_number", nullable = false, updatable = false, unique = true)
	private int memberNumber;

	@Column(name = "failed_login_attempts", nullable = false)
	private int failedLoginAttempts;

	@Column(name = "login_locked_until")
	private Instant loginLockedUntil;

	/** When the member asked for their account to be deleted; null when no request is open. The coach deletes. */
	@Column(name = "deletion_requested_at")
	private Instant deletionRequestedAt;

	protected Member() {
	}

	public Member(UUID id, String email, String fullName, String phone, Integer heightCm, BigDecimal weightKg,
			String sportsBackground, MemberStatus status, Instant createdAt) {
		this.id = id;
		this.email = email;
		this.fullName = fullName;
		this.phone = phone;
		this.heightCm = heightCm;
		this.weightKg = weightKg;
		this.sportsBackground = sportsBackground;
		this.status = status;
		this.createdAt = createdAt;
	}

	public UUID getId() {
		return id;
	}

	public int getMemberNumber() {
		return memberNumber;
	}

	/** Only for a member that has none yet; an assigned number is never replaced. */
	public void assignMemberNumber(int number) {
		if (memberNumber != 0) {
			throw new IllegalStateException("Üye numarası değiştirilemez.");
		}
		this.memberNumber = number;
	}

	public String getEmail() {
		return email;
	}

	public String getFullName() {
		return fullName;
	}

	public void setFullName(String fullName) {
		this.fullName = fullName;
	}

	public String getPhone() {
		return phone;
	}

	public void setPhone(String phone) {
		this.phone = phone;
	}

	public Integer getHeightCm() {
		return heightCm;
	}

	public void setHeightCm(Integer heightCm) {
		this.heightCm = heightCm;
	}

	public BigDecimal getWeightKg() {
		return weightKg;
	}

	public void setWeightKg(BigDecimal weightKg) {
		this.weightKg = weightKg;
	}

	public String getSportsBackground() {
		return sportsBackground;
	}

	public void setSportsBackground(String sportsBackground) {
		this.sportsBackground = sportsBackground;
	}

	public MemberStatus getStatus() {
		return status;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getVerifiedAt() {
		return verifiedAt;
	}

	public boolean isRemindersEnabled() {
		return remindersEnabled;
	}

	public java.math.BigDecimal getGoalWeightKg() {
		return goalWeightKg;
	}

	public java.math.BigDecimal getGoalBodyFatPercent() {
		return goalBodyFatPercent;
	}

	public void setGoals(java.math.BigDecimal goalWeightKg, java.math.BigDecimal goalBodyFatPercent) {
		this.goalWeightKg = goalWeightKg;
		this.goalBodyFatPercent = goalBodyFatPercent;
	}

	public void setRemindersEnabled(boolean remindersEnabled) {
		this.remindersEnabled = remindersEnabled;
	}

	public boolean isActive() {
		return status == MemberStatus.ACTIVE;
	}

	public void activate(Instant verifiedAt) {
		this.status = MemberStatus.ACTIVE;
		this.verifiedAt = verifiedAt;
	}

	public Instant getHealthDataConsentAt() {
		return healthDataConsentAt;
	}

	public boolean hasHealthDataConsent() {
		return healthDataConsentAt != null;
	}

	/** Idempotent: re-accepting keeps the original timestamp, which is the one that counts. */
	public void grantHealthDataConsent(Instant grantedAt) {
		if (this.healthDataConsentAt == null) {
			this.healthDataConsentAt = grantedAt;
		}
	}

	/**
	 * The member takes the consent back (KVKK m. 6 and 11: it may be withdrawn at any time). Nothing more is recorded
	 * from now on, the gates in the services see to that, and the height and weight on the profile go at once; the
	 * coach is told to delete the health records kept so far.
	 */
	public void withdrawHealthDataConsent() {
		this.healthDataConsentAt = null;
		this.heightCm = null;
		this.weightKg = null;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public void setPasswordHash(String passwordHash) {
		this.passwordHash = passwordHash;
	}

	public boolean hasPassword() {
		return passwordHash != null;
	}

	public MemberGender getGender() {
		return gender;
	}

	public void setGender(MemberGender gender) {
		this.gender = gender;
	}

	public Integer getAge() {
		return age;
	}

	public void setAge(Integer age) {
		this.age = age;
	}

	public void setEmail(String email) {
		this.email = email;
	}

	public boolean isLoginLockedAt(Instant now) {
		return loginLockedUntil != null && loginLockedUntil.isAfter(now);
	}

	/** Counts a wrong password and locks sign-in for {@code lockFor} once the limit is reached. */
	public void registerFailedLogin(Instant now, java.time.Duration lockFor, int maxAttempts) {
		failedLoginAttempts++;
		if (failedLoginAttempts >= maxAttempts) {
			loginLockedUntil = now.plus(lockFor);
			failedLoginAttempts = 0;
		}
	}

	public void registerSuccessfulLogin() {
		failedLoginAttempts = 0;
		loginLockedUntil = null;
	}

	public Instant getDeletionRequestedAt() {
		return deletionRequestedAt;
	}

	/** Asking twice keeps the first date: it is when the wait started. */
	public void requestDeletion(Instant now) {
		if (deletionRequestedAt == null) {
			deletionRequestedAt = now;
		}
	}

	public void withdrawDeletionRequest() {
		deletionRequestedAt = null;
	}
}
