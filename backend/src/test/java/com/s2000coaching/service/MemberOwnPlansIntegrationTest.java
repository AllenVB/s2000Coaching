package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.web.dto.ExerciseResponse;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest.SetEntry;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertExerciseRequest;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * A member's own programmes against the real schema: they sit next to the coach's active plan without replacing it,
 * take exercises only from the catalogue, are logged and counted like any plan, and only their owner edits them.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class MemberOwnPlansIntegrationTest {

	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private TrainingPlanService trainingPlanService;
	@Autowired
	private WorkoutLogService workoutLogService;
	@Autowired
	private MuscleLoadService muscleLoadService;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private Clock clock;

	private Member newMember() {
		Member member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Test Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		return memberRepository.save(member);
	}

	private ExerciseResponse squat() {
		return exerciseService.create(new UpsertExerciseRequest("Squat " + UUID.randomUUID(), MuscleGroup.BACAK, null,
				null, List.of(Muscle.ON_BACAK, Muscle.KALCA), List.of()));
	}

	private static UpsertPlanExerciseRequest fromCatalogue(UUID exerciseId) {
		return new UpsertPlanExerciseRequest(exerciseId, null, null, null, List.of("8", "8", "8"), null, null, null);
	}

	@Test
	void shouldKeepTheOwnProgrammeNextToTheCoachsActivePlan() {
		Member member = newMember();
		TrainingPlanResponse coachPlan = trainingPlanService.createForMember(member.getId(),
				new UpsertTrainingPlanRequest("Koçun planı", null), null, false);

		TrainingPlanResponse own = trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Benim", null));

		assertThat(own.active()).isFalse();
		assertThat(own.days()).hasSize(1);
		assertThat(workoutLogService.findActivePlan(member.getId())).get()
				.extracting(TrainingPlanResponse::id).isEqualTo(coachPlan.id());
		assertThat(workoutLogService.listOwnPlans(member.getId())).extracting(TrainingPlanResponse::id)
				.containsExactly(own.id());
		assertThat(trainingPlanService.listForMember(member.getId())).extracting(TrainingPlanResponse::id)
				.containsExactly(coachPlan.id());
		assertThat(trainingPlanService.listOwnPlansAsCoach(member.getId())).extracting(TrainingPlanResponse::id)
				.containsExactly(own.id());
	}

	@Test
	void shouldLogTheOwnProgrammeAndCountItOnTheMuscleMap() {
		Member member = newMember();
		ExerciseResponse squat = squat();
		TrainingPlanResponse own = trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Bacak", null));
		UUID dayId = own.days().get(0).id();
		own = trainingPlanService.addOwnExercise(member, dayId, fromCatalogue(squat.id()));
		UUID planExerciseId = own.days().get(0).exercises().get(0).id();

		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, LocalDate.now(clock), null, List.of(
				new SetEntry(planExerciseId, 1, 8, new BigDecimal("100"), null),
				new SetEntry(planExerciseId, 2, 8, new BigDecimal("100"), null))));

		var load = muscleLoadService.forMember(member.getId(), 7);
		assertThat(load.workouts()).isEqualTo(1);
		assertThat(load.muscles()).filteredOn(entry -> entry.muscle() == Muscle.ON_BACAK)
				.singleElement().extracting(entry -> entry.sets()).isEqualTo(2.0);
		assertThat(workoutLogService.listOwnPlans(member.getId()).get(0).days().get(0).exercises().get(0)
				.lastPerformed()).hasSize(2);
	}

	@Test
	void shouldTakeExercisesOnlyFromTheCatalogue() {
		Member member = newMember();
		TrainingPlanResponse own = trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Benim", null));
		UUID dayId = own.days().get(0).id();

		assertThatThrownBy(() -> trainingPlanService.addOwnExercise(member, dayId,
				new UpsertPlanExerciseRequest(null, "Uydurma hareket", null, null, List.of("10"), null, null, null)))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldLetOnlyTheOwnerEditTheOwnProgramme() {
		Member owner = newMember();
		Member other = newMember();
		TrainingPlanResponse own = trainingPlanService.createOwnPlan(owner, new UpsertTrainingPlanRequest("Benim", null));
		UUID dayId = own.days().get(0).id();
		UpsertPlanDayRequest day = new UpsertPlanDayRequest("Gün 2", null);

		assertThatThrownBy(() -> trainingPlanService.addOwnDay(other, own.id(), day)).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> trainingPlanService.deleteOwnPlan(other, own.id())).isInstanceOf(NotFoundException.class);
		// The coach reads it but does not change it.
		assertThatThrownBy(() -> trainingPlanService.addDay(own.id(), day)).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> trainingPlanService.updateDay(dayId, day)).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> trainingPlanService.activatePlan(own.id())).isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> trainingPlanService.deletePlan(own.id())).isInstanceOf(BadRequestException.class);

		assertThat(trainingPlanService.addOwnDay(owner, own.id(), day).days()).hasSize(2);
	}

	@Test
	void shouldNotLetTheMemberEditTheCoachsPlanThroughTheirOwnEndpoints() {
		Member member = newMember();
		TrainingPlanResponse coachPlan = trainingPlanService.createForMember(member.getId(),
				new UpsertTrainingPlanRequest("Koçun planı", null), null, false);

		assertThatThrownBy(() -> trainingPlanService.updateOwnPlan(member, coachPlan.id(),
				new UpsertTrainingPlanRequest("Değiştirdim", null))).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> trainingPlanService.addOwnExercise(member, coachPlan.days().get(0).id(),
				fromCatalogue(squat().id()))).isInstanceOf(NotFoundException.class);
	}

	@Test
	void shouldLimitHowManyOwnProgrammesAMemberKeeps() {
		Member member = newMember();
		for (int i = 0; i < TrainingPlanService.MAX_OWN_PLANS; i++) {
			trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Program " + i, null));
		}

		assertThatThrownBy(() -> trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Bir tane daha", null)))
				.isInstanceOf(BadRequestException.class);
	}

	@Test
	void shouldDeleteTheOwnProgrammeWithItsLogs() {
		Member member = newMember();
		ExerciseResponse squat = squat();
		TrainingPlanResponse own = trainingPlanService.createOwnPlan(member, new UpsertTrainingPlanRequest("Benim", null));
		UUID dayId = own.days().get(0).id();
		own = trainingPlanService.addOwnExercise(member, dayId, fromCatalogue(squat.id()));
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, LocalDate.now(clock), null,
				List.of(new SetEntry(own.days().get(0).exercises().get(0).id(), 1, 5, new BigDecimal("80"), null))));

		trainingPlanService.deleteOwnPlan(member, own.id());

		assertThat(workoutLogService.listOwnPlans(member.getId())).isEmpty();
		assertThat(workoutLogService.listLogs(member.getId())).isEmpty();
	}
}
