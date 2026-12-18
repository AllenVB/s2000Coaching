package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.mail.MailDelivery;
import com.s2000coaching.domain.MemberGender;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.VerificationPurpose;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.CoachNoteRepository;
import com.s2000coaching.repository.MeasurementRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MemberSessionRepository;
import com.s2000coaching.repository.MemberVerificationCodeRepository;
import com.s2000coaching.repository.MessageRepository;
import com.s2000coaching.repository.NutritionPlanRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.CreateMemberRequest;
import com.s2000coaching.web.dto.UpdateMemberRequest;
import com.s2000coaching.web.dto.UpdateOwnProfileRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MemberServiceTest {

	@Mock
	private MemberRepository memberRepository;

	@Mock
	private MemberVerificationCodeRepository codeRepository;

	@Mock
	private MemberSessionRepository sessionRepository;

	@Mock
	private CoachNoteRepository coachNoteRepository;

	@Mock
	private MeasurementRepository measurementRepository;

	@Mock
	private WorkoutLogRepository workoutLogRepository;

	@Mock
	private TrainingPlanRepository trainingPlanRepository;

	@Mock
	private NutritionPlanRepository nutritionPlanRepository;

	@Mock
	private MessageRepository messageRepository;

	@Mock
	private AdminOrderService adminOrderService;

	@Mock
	private VerificationCodeService verificationCodeService;

	@Mock
	private ProgressPhotoService progressPhotoService;

	@Mock
	private MemberDataEraser eraser;

	@Mock
	private com.s2000coaching.repository.CoachAccountRepository coachRepository;

	private MemberService memberService;

	@BeforeEach
	void setUp() {
		memberService = new MemberService(memberRepository, new MemberIdentity(memberRepository, coachRepository), codeRepository, sessionRepository,
				coachNoteRepository, measurementRepository, workoutLogRepository, trainingPlanRepository,
				nutritionPlanRepository, messageRepository, adminOrderService, verificationCodeService,
				progressPhotoService, java.util.List.of(eraser));
	}

	private static CreateMemberRequest request(String email) {
		return new CreateMemberRequest(email, "  Ahmet Yılmaz ", " +905551112233 ", MemberGender.MALE, 30,
				null, null, " 5 yıl fitness, 2 yıl powerlifting ");
	}

	private static Member pendingMember() {
		return new Member(UUID.randomUUID(), "sporcu@example.com", "Ahmet Yılmaz", "+905551112233", 182,
				new BigDecimal("84.50"), "5 yıl fitness", MemberStatus.PENDING_VERIFICATION, Instant.now());
	}

	@Nested
	class Creating {

		@Test
		void shouldCreatePendingMemberWithNormalizedFieldsAndMailACode() {
			when(memberRepository.existsByEmail("sporcu@example.com")).thenReturn(false);
			when(memberRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

			when(verificationCodeService.issueAndSend(any(Member.class), eq(VerificationPurpose.REGISTRATION)))
					.thenReturn(MailDelivery.SENT);

			var created = memberService.createMember(request("  Sporcu@Example.COM "));
			var response = created.member();

			assertThat(created.inviteDelivery()).isEqualTo(MailDelivery.SENT);
			assertThat(response.email()).isEqualTo("sporcu@example.com");
			assertThat(response.fullName()).isEqualTo("Ahmet Yılmaz");
			assertThat(response.phone()).isEqualTo("+905551112233");
			assertThat(response.sportsBackground()).isEqualTo("5 yıl fitness, 2 yıl powerlifting");
			assertThat(response.status()).isEqualTo(MemberStatus.PENDING_VERIFICATION);
			assertThat(response.verifiedAt()).isNull();
			assertThat(response.heightCm()).isNull();
			assertThat(response.weightKg()).isNull();
			verify(verificationCodeService).issueAndSend(any(Member.class), eq(VerificationPurpose.REGISTRATION));
			// Any order already placed with this address joins the new member's history.
			verify(adminOrderService).linkOrdersTo(any(Member.class));
		}

		@Test
		void shouldRefuseHeightAndWeightForANewMemberWhoHasNotConsentedAndCreateNothing() {
			var withHeight = new CreateMemberRequest("sporcu@example.com", "Ahmet Yılmaz", "", null, null,
					182, null, "Fitness");
			var withWeight = new CreateMemberRequest("sporcu@example.com", "Ahmet Yılmaz", "", null, null,
					null, new BigDecimal("84.50"), "Fitness");

			assertThatThrownBy(() -> memberService.createMember(withHeight))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("açık rıza");
			assertThatThrownBy(() -> memberService.createMember(withWeight))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("açık rıza");
			verify(memberRepository, never()).save(any());
			verify(verificationCodeService, never()).issueAndSend(any(Member.class), any());
		}

		@Test
		void shouldRejectAnEmailThatIsAlreadyRegistered() {
			when(memberRepository.existsByEmail("sporcu@example.com")).thenReturn(true);

			assertThatThrownBy(() -> memberService.createMember(request("Sporcu@Example.com")))
					.isInstanceOf(ConflictException.class)
					.hasMessageContaining("zaten bir hesap var");

			verify(memberRepository, never()).save(any());
			verify(verificationCodeService, never()).issueAndSend(any(), any());
		}
	}

	@Nested
	class CompletingRegistration {

		@Test
		void shouldActivateMemberWhenTheCodeMatches() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));
			when(verificationCodeService.tryConsume(member.getId(), VerificationPurpose.REGISTRATION, "123456"))
					.thenReturn(VerificationOutcome.OK);

			var response = memberService.completeRegistration(member.getId(), "123456");

			assertThat(response.status()).isEqualTo(MemberStatus.ACTIVE);
			assertThat(response.verifiedAt()).isNotNull();
			assertThat(member.isActive()).isTrue();
		}

		@Test
		void shouldLeaveMemberPendingWhenTheCodeIsWrong() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));
			when(verificationCodeService.tryConsume(member.getId(), VerificationPurpose.REGISTRATION, "000000"))
					.thenReturn(VerificationOutcome.MISMATCH);

			assertThatThrownBy(() -> memberService.completeRegistration(member.getId(), "000000"))
					.isInstanceOf(BadRequestException.class);

			assertThat(member.getStatus()).isEqualTo(MemberStatus.PENDING_VERIFICATION);
		}

		@Test
		void shouldRejectVerifyingAnAlreadyActiveMember() {
			Member member = pendingMember();
			member.activate(Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			assertThatThrownBy(() -> memberService.completeRegistration(member.getId(), "123456"))
					.isInstanceOf(ConflictException.class)
					.hasMessageContaining("zaten onaylanmış");

			verify(verificationCodeService, never()).tryConsume(any(), any(), any());
		}

		@Test
		void shouldRejectResendingToAnActiveMember() {
			Member member = pendingMember();
			member.activate(Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			assertThatThrownBy(() -> memberService.resendRegistrationCode(member.getId()))
					.isInstanceOf(ConflictException.class);

			verify(verificationCodeService, never()).issueAndSend(any(), any());
		}

		@Test
		void shouldResendToAPendingMember() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));
			when(verificationCodeService.issueAndSend(member, VerificationPurpose.REGISTRATION))
					.thenReturn(MailDelivery.SENT);

			assertThat(memberService.resendRegistrationCode(member.getId())).isEqualTo(MailDelivery.SENT);

			verify(verificationCodeService).issueAndSend(member, VerificationPurpose.REGISTRATION);
		}

		@Test
		void shouldPassOnAFailedMailSoTheMemberIsStillCreatedButTheCoachIsTold() {
			when(memberRepository.existsByEmail("sporcu@example.com")).thenReturn(false);
			when(memberRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
			when(verificationCodeService.issueAndSend(any(Member.class), eq(VerificationPurpose.REGISTRATION)))
					.thenReturn(MailDelivery.FAILED);

			var created = memberService.createMember(request("sporcu@example.com"));

			assertThat(created.member().status()).isEqualTo(MemberStatus.PENDING_VERIFICATION);
			assertThat(created.inviteDelivery()).isEqualTo(MailDelivery.FAILED);
		}
	}

	@Nested
	class Updating {

		@Test
		void shouldLetTheCoachChangeEverythingIncludingNameGenderAndEmail() {
			Member member = pendingMember();
			member.grantHealthDataConsent(Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));
			when(memberRepository.existsByEmail("yeni@example.com")).thenReturn(false);

			var response = memberService.updateMember(member.getId(), new UpdateMemberRequest(
					"  Yeni@Example.COM ", "  Mehmet Demir ", MemberGender.FEMALE, 31, " +905559998877 ", 175,
					new BigDecimal("79.00"), "  Yüzme  "));

			assertThat(response.fullName()).isEqualTo("Mehmet Demir");
			assertThat(response.email()).isEqualTo("yeni@example.com");
			assertThat(response.gender()).isEqualTo(MemberGender.FEMALE);
			assertThat(response.age()).isEqualTo(31);
			assertThat(response.phone()).isEqualTo("+905559998877");
			assertThat(response.heightCm()).isEqualTo(175);
			assertThat(response.weightKg()).isEqualByComparingTo("79.00");
			assertThat(response.sportsBackground()).isEqualTo("Yüzme");
		}

		@Test
		void shouldRefuseAnEmailThatBelongsToAnotherMember() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));
			when(memberRepository.existsByEmail("baskasi@example.com")).thenReturn(true);

			assertThatThrownBy(() -> memberService.updateMember(member.getId(), new UpdateMemberRequest(
					"baskasi@example.com", "Ad Soyad", null, null, null, null, null, "Fitness")))
					.isInstanceOf(ConflictException.class);
			assertThat(member.getEmail()).isEqualTo("sporcu@example.com");
		}

		@Test
		void shouldKeepTheAddressWhenOnlyItsCaseOrSpacingDiffers() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			memberService.updateMember(member.getId(), new UpdateMemberRequest(
					" Sporcu@Example.com ", "Ad Soyad", null, null, "", null, null, "Fitness"));

			verify(memberRepository, never()).existsByEmail(any());
			assertThat(member.getEmail()).isEqualTo("sporcu@example.com");
		}

		@Test
		void shouldRefuseHeightAndWeightFromTheCoachWhenTheMemberHasNotConsentedAndChangeNothing() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			assertThatThrownBy(() -> memberService.updateMember(member.getId(), new UpdateMemberRequest(
					"yeni@example.com", "Yeni Ad", null, null, "", 180, new BigDecimal("80.00"), "Fitness")))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("açık rıza");
			assertThat(member.getEmail()).isEqualTo("sporcu@example.com");
			assertThat(member.getFullName()).isEqualTo("Ahmet Yılmaz");
		}

		@Test
		void shouldFailForAnUnknownMember() {
			UUID unknown = UUID.randomUUID();
			when(memberRepository.findById(unknown)).thenReturn(Optional.empty());

			assertThatThrownBy(() -> memberService.updateMember(unknown, new UpdateMemberRequest(
					"a@example.com", "Ad Soyad", null, null, "+905551112233", 180, new BigDecimal("80.00"), "Fitness")))
					.isInstanceOf(NotFoundException.class);
		}

		@Test
		void shouldLetAMemberEditTheirOwnDetailsButNotTheirNameOrGender() {
			Member member = pendingMember();
			member.setGender(MemberGender.MALE);
			member.grantHealthDataConsent(Instant.now());
			String name = member.getFullName();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			var response = memberService.updateOwnProfile(member.getId(), new UpdateOwnProfileRequest(
					33, " +905559998877 ", 175, new BigDecimal("79.50"), "  Yüzme  "));

			assertThat(response.age()).isEqualTo(33);
			assertThat(response.phone()).isEqualTo("+905559998877");
			assertThat(response.heightCm()).isEqualTo(175);
			assertThat(response.weightKg()).isEqualByComparingTo("79.50");
			assertThat(response.sportsBackground()).isEqualTo("Yüzme");
			// The form has no way to name these, so they come out as they went in.
			assertThat(response.fullName()).isEqualTo(name);
			assertThat(response.gender()).isEqualTo(MemberGender.MALE);
			assertThat(response.email()).isEqualTo("sporcu@example.com");
		}

		@Test
		void shouldStoreAnEmptyPhoneAsEmptyNotNull() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			var response = memberService.updateOwnProfile(member.getId(), new UpdateOwnProfileRequest(
					33, null, null, null, "Yüzme"));

			assertThat(response.phone()).isEmpty();
		}

		@Test
		void shouldRefuseHeightAndWeightFromAMemberWithoutTheHealthDataConsent() {
			Member member = new Member(UUID.randomUUID(), "sporcu@example.com", "Ahmet Yılmaz", "", null, null,
					"fitness", MemberStatus.ACTIVE, Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			assertThatThrownBy(() -> memberService.updateOwnProfile(member.getId(), new UpdateOwnProfileRequest(
					33, null, 175, null, "Yüzme")))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("açık rıza");
			assertThat(member.getHeightCm()).isNull();
			assertThat(member.getAge()).isNull();
		}

		@Test
		void shouldSaveTheOtherDetailsOfAMemberWithoutTheConsentAndKeepHealthDataEmpty() {
			Member member = new Member(UUID.randomUUID(), "sporcu@example.com", "Ahmet Yılmaz", "", null, null,
					"fitness", MemberStatus.ACTIVE, Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			var response = memberService.updateOwnProfile(member.getId(), new UpdateOwnProfileRequest(
					33, null, null, null, "Yüzme"));

			assertThat(response.age()).isEqualTo(33);
			assertThat(response.heightCm()).isNull();
			assertThat(response.weightKg()).isNull();
		}
	}

	@Nested
	class HealthDataConsent {

		@Test
		void shouldClearTheConsentAndTheHeightAndWeightWhenItIsWithdrawn() {
			Member member = pendingMember();
			member.grantHealthDataConsent(Instant.now());
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			var response = memberService.withdrawHealthDataConsent(member.getId());

			assertThat(response.healthDataConsentAt()).isNull();
			assertThat(response.heightCm()).isNull();
			assertThat(response.weightKg()).isNull();
			assertThat(member.hasHealthDataConsent()).isFalse();
		}

		@Test
		void shouldLetTheConsentBeGivenAgainAfterItWasWithdrawn() {
			Member member = pendingMember();
			member.grantHealthDataConsent(Instant.parse("2026-01-01T00:00:00Z"));
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			memberService.withdrawHealthDataConsent(member.getId());
			var response = memberService.grantHealthDataConsent(member.getId());

			assertThat(response.healthDataConsentAt()).isAfter(Instant.parse("2026-01-01T00:00:00Z"));
		}
	}

	@Nested
	class Deleting {

		@Test
		void shouldRemoveSessionsAndCodesBeforeTheMember() {
			Member member = pendingMember();
			when(memberRepository.findById(member.getId())).thenReturn(Optional.of(member));

			memberService.deleteMember(member.getId());

			InOrder inOrder = Mockito.inOrder(sessionRepository, codeRepository, coachNoteRepository,
					measurementRepository, workoutLogRepository, trainingPlanRepository,
					nutritionPlanRepository, messageRepository, progressPhotoService, eraser, adminOrderService,
					memberRepository);
			inOrder.verify(sessionRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(codeRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(coachNoteRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(measurementRepository).deleteAllByMemberId(member.getId());
			// Logs reference plan days, so they must be removed before the plans.
			inOrder.verify(workoutLogRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(trainingPlanRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(nutritionPlanRepository).deleteAllByMemberId(member.getId());
			inOrder.verify(messageRepository).deleteAllByMemberId(member.getId());
			// Through the service, not the repository: the files have to go with the rows, or
			// body photos stay on disk after the member asked to be removed.
			inOrder.verify(progressPhotoService).deleteAllOfMember(member.getId());
			// Features that own member data register an eraser; none can be forgotten here.
			inOrder.verify(eraser).eraseAllOf(member.getId());
			// Orders are detached, never deleted: they outlive the membership.
			inOrder.verify(adminOrderService).unlinkOrdersOf(member.getId());
			inOrder.verify(memberRepository).delete(member);
		}

		@Test
		void shouldFailForAnUnknownMember() {
			UUID unknown = UUID.randomUUID();
			when(memberRepository.findById(unknown)).thenReturn(Optional.empty());

			assertThatThrownBy(() -> memberService.deleteMember(unknown))
					.isInstanceOf(NotFoundException.class)
					.hasMessageContaining("Üye bulunamadı");
		}
	}
}
