package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.SetLogRepository;
import com.s2000coaching.repository.TrainingPlanDayRepository;
import com.s2000coaching.repository.TrainingPlanExerciseRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TrainingPlanServiceTest {

	@Mock
	private TrainingPlanRepository planRepository;

	@Mock
	private TrainingPlanDayRepository dayRepository;

	@Mock
	private TrainingPlanExerciseRepository planExerciseRepository;

	@Mock
	private WorkoutLogRepository workoutLogRepository;

	@Mock
	private SetLogRepository setLogRepository;

	@Mock
	private ExerciseService exerciseService;

	@Mock
	private MemberService memberService;

	private TrainingPlanService trainingPlanService;
	private Member member;
	private Exercise squat;

	@BeforeEach
	void setUp() {
		trainingPlanService = new TrainingPlanService(planRepository, dayRepository, planExerciseRepository,
				workoutLogRepository, setLogRepository, exerciseService, memberService);
		member = new Member(UUID.randomUUID(), "sporcu@example.com", "Ahmet Yılmaz", "+905551112233", 182,
				new BigDecimal("84.50"), "5 yıl fitness", MemberStatus.ACTIVE, Instant.now());
		squat = new Exercise(UUID.randomUUID(), "Squat", MuscleGroup.BACAK, null, null, Instant.now());
	}

	/** A template with one day holding one exercise. */
	private TrainingPlan templateWithOneExercise() {
		TrainingPlan template = new TrainingPlan(UUID.randomUUID(), null, "PPL", null, false, Instant.now());
		TrainingPlanDay day = new TrainingPlanDay(UUID.randomUUID(), template, 1, "Gün 1", "notu");
		template.getDays().add(day);
		day.getExercises().add(new TrainingPlanExercise(UUID.randomUUID(), day, squat, 1, 4, "6-8",
				new BigDecimal("80.00"), 120, null));
		return template;
	}

	@Nested
	class AssigningATemplate {

		@Test
		void shouldDeepCopyTheTemplateAndActivateTheCopy() {
			TrainingPlan template = templateWithOneExercise();
			when(memberService.requireMember(member.getId())).thenReturn(member);
			when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
			when(planRepository.findById(template.getId())).thenReturn(Optional.of(template));
			when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId())).thenReturn(List.of());

			var response = trainingPlanService.createForMember(member.getId(),
					new UpsertTrainingPlanRequest("Ekim Bloğu", null), template.getId(), false);

			assertThat(response.active()).isTrue();
			assertThat(response.template()).isFalse();
			assertThat(response.days()).singleElement().satisfies(day -> {
				assertThat(day.name()).isEqualTo("Gün 1");
				assertThat(day.exercises()).singleElement().satisfies(exercise -> {
					assertThat(exercise.exercise().name()).isEqualTo("Squat");
					assertThat(exercise.setCount()).isEqualTo(4);
					// A copy, not a reference: the ids must differ from the template's.
					assertThat(exercise.id()).isNotEqualTo(template.getDays().get(0).getExercises().get(0).getId());
				});
				assertThat(day.id()).isNotEqualTo(template.getDays().get(0).getId());
			});
		}

		@Test
		void shouldRefuseToCopySomethingThatIsNotATemplate() {
			TrainingPlan otherMembersPlan = new TrainingPlan(UUID.randomUUID(), member, "Başkasının planı",
					null, true, Instant.now());
			when(memberService.requireMember(member.getId())).thenReturn(member);
			when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
			when(planRepository.findById(otherMembersPlan.getId())).thenReturn(Optional.of(otherMembersPlan));

			assertThatThrownBy(() -> trainingPlanService.createForMember(member.getId(),
					new UpsertTrainingPlanRequest("Kopya", null), otherMembersPlan.getId(), false))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("Yalnızca şablonlar");
		}
	}

	@Nested
	class StandardDays {

		private TrainingPlan create(boolean blank) {
			when(memberService.requireMember(member.getId())).thenReturn(member);
			when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
			when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId())).thenReturn(List.of());
			trainingPlanService.createForMember(member.getId(), new UpsertTrainingPlanRequest("Ekim", null),
					null, blank);
			ArgumentCaptor<TrainingPlan> saved = ArgumentCaptor.forClass(TrainingPlan.class);
			verify(planRepository).save(saved.capture());
			return saved.getValue();
		}

		@Test
		void shouldStartWithOneEmptyDay() {
			TrainingPlan plan = create(false);

			assertThat(plan.getDays()).extracting(TrainingPlanDay::getName).containsExactly("Gün 1");
			assertThat(plan.getDays()).extracting(TrainingPlanDay::getDayOrder).containsExactly(1);
			assertThat(plan.getDays()).allSatisfy(day -> assertThat(day.getExercises()).isEmpty());
		}

		/** A programme always has a first day, so "blank" no longer means no days at all. */
		@Test
		void shouldStillHaveTheFirstDayWhenBlankIsAsked() {
			assertThat(create(true).getDays()).extracting(TrainingPlanDay::getName).containsExactly("Gün 1");
		}

		@Test
		void shouldGiveATemplateTheSameDays() {
			when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

			var response = trainingPlanService.createTemplate(new UpsertTrainingPlanRequest("PPL", null), false);

			assertThat(response.days()).extracting(day -> day.name()).containsExactly("Gün 1");
		}

		@Test
		void shouldCopyATemplateInsteadOfAddingDaysOnTopOfIt() {
			TrainingPlan template = templateWithOneExercise();
			when(memberService.requireMember(member.getId())).thenReturn(member);
			when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
			when(planRepository.findById(template.getId())).thenReturn(Optional.of(template));
			when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId())).thenReturn(List.of());

			var response = trainingPlanService.createForMember(member.getId(),
					new UpsertTrainingPlanRequest("Ekim", null), template.getId(), false);

			assertThat(response.days()).hasSize(1);
		}
	}

	@Test
	void shouldCarryPerSetTargetsIntoACopiedPlan() {
		TrainingPlan template = templateWithOneExercise();
		template.getDays().get(0).getExercises().get(0).setSetReps("8|8|6");
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
		when(planRepository.findById(template.getId())).thenReturn(Optional.of(template));
		when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId())).thenReturn(List.of());

		var response = trainingPlanService.createForMember(member.getId(),
				new UpsertTrainingPlanRequest("Kopya", null), template.getId(), false);

		assertThat(response.days().get(0).exercises().get(0).setReps()).containsExactly("8", "8", "6");
	}

	@Test
	void shouldCarryDropsClustersAndSupersetsIntoACopiedPlan() {
		TrainingPlan template = templateWithOneExercise();
		var source = template.getDays().get(0).getExercises().get(0);
		source.setSetReps("8|8|6");
		source.setSetTypes("NORMAL|NORMAL|DROP");
		source.setSetDrops("||2:6:25");
		source.setSetClusters("1-2:20:");
		source.setSupersetNext(true);
		when(memberService.requireMember(member.getId())).thenReturn(member);
		when(planRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
		when(planRepository.findById(template.getId())).thenReturn(Optional.of(template));
		when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId())).thenReturn(List.of());

		var copied = trainingPlanService.createForMember(member.getId(),
				new UpsertTrainingPlanRequest("Kopya", null), template.getId(), false).days().get(0).exercises().get(0);

		assertThat(copied.drops().get(2)).isEqualTo(new com.s2000coaching.web.dto.SetDrop(2, "6", 25));
		assertThat(copied.clusters()).containsExactly(new com.s2000coaching.web.dto.SetCluster(1, 2, 20, null));
		assertThat(copied.supersetWithNext()).isTrue();
	}

	@Nested
	class PerSetReps {

		private TrainingPlanDay day;

		@BeforeEach
		void day() {
			TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, "Plan", null, true, Instant.now());
			day = new TrainingPlanDay(UUID.randomUUID(), plan, 1, "Gün 1", null);
			plan.getDays().add(day);
			when(dayRepository.findById(day.getId())).thenReturn(Optional.of(day));
			org.mockito.Mockito.lenient().when(exerciseService.resolve(squat.getId(), null)).thenReturn(squat);
		}

		private void add(String... setReps) {
			trainingPlanService.addExercise(day.getId(),
					new UpsertPlanExerciseRequest(squat.getId(), null, null, null, List.of(setReps), null, null, null));
		}

		@Test
		void shouldDeriveSetCountAndRepsFromTheSetsThatAreFilled() {
			add("30", " 25 ", "20", "");

			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetCount()).isEqualTo(3);
			assertThat(saved.getReps()).isEqualTo("30-25-20");
			assertThat(saved.getSetReps()).isEqualTo("30|25|20");
		}

		@Test
		void shouldStoreWhatKindEachSetIsAndNothingWhenAllAreWorkingSets() {
			trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(squat.getId(), null, null, null,
					List.of("15", "8", "8", "6", ""), java.util.Arrays.asList("isinma", "", null, "TUKENIS", "BACKOFF"), null, null, null));
			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetReps()).isEqualTo("15|8|8|6");
			// A kind given for a set that is not filled (the fifth) is dropped with it.
			assertThat(saved.getSetTypes()).isEqualTo("ISINMA|NORMAL|NORMAL|TUKENIS");
			assertThat(TrainingPlanMapper.setTypesOf(saved)).containsExactly("ISINMA", "NORMAL", "NORMAL", "TUKENIS");

			add("10", "10");
			TrainingPlanExercise plain = day.getExercises().get(1);
			assertThat(plain.getSetTypes()).isNull();
			assertThat(TrainingPlanMapper.setTypesOf(plain)).containsExactly("NORMAL", "NORMAL");
		}

		@Test
		void shouldKeepDropsClustersAndASupersetAndCarryThemIntoTheResponse() {
			trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(squat.getId(), null, null, null,
					List.of("10", "8", "6", "12"), List.of("NORMAL", "NORMAL", "NORMAL", "DROP"), null, 90, null,
					java.util.Arrays.asList(null, null, null, new com.s2000coaching.web.dto.SetDrop(2, "8-10", 20)),
					List.of(new com.s2000coaching.web.dto.SetCluster(1, 2, 15, -2)), true));

			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetTypes()).isEqualTo("NORMAL|NORMAL|NORMAL|DROP");
			assertThat(saved.getSetDrops()).isEqualTo("|||2:8-10:20");
			assertThat(saved.getSetClusters()).isEqualTo("1-2:15:-2");
			assertThat(saved.isSupersetNext()).isTrue();

			var response = TrainingPlanMapper.toExerciseResponse(saved, List.of(), List.of());
			assertThat(response.drops()).containsExactly(null, null, null, new com.s2000coaching.web.dto.SetDrop(2, "8-10", 20));
			assertThat(response.clusters()).containsExactly(new com.s2000coaching.web.dto.SetCluster(1, 2, 15, -2));
			assertThat(response.supersetWithNext()).isTrue();
		}

		@Test
		void shouldKeepEachSetsWeightPercent() {
			trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(squat.getId(), null, null, null,
					List.of("12", "8", "8"), List.of("ISINMA", "NORMAL", "NORMAL"), null, null, null, null, null, null,
					java.util.Arrays.asList(70, 100, null)));

			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetWeightPercents()).isEqualTo("70|100|");
			assertThat(TrainingPlanMapper.toExerciseResponse(saved, List.of(), List.of()).setWeightPercents())
					.containsExactly(70, 100, null);
		}

		@Test
		void shouldRefuseADropSetWithoutItsDrops() {
			assertThatThrownBy(() -> trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(squat.getId(),
					null, null, null, List.of("10"), List.of("DROP"), null, null, null)))
					.isInstanceOf(com.s2000coaching.exception.BadRequestException.class)
					.hasMessageContaining("drop set");
		}

		@Test
		void shouldRefuseAnUnknownKindOfSet() {
			assertThatThrownBy(() -> trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(squat.getId(),
					null, null, null, List.of("10"), List.of("DROPSET"), null, null, null)))
					.isInstanceOf(com.s2000coaching.exception.BadRequestException.class)
					.hasMessageContaining("set türü");
		}

		@Test
		void shouldAcceptTenSets() {
			add("12", "12", "10", "10", "8", "8", "6", "6", "4", "4");

			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetCount()).isEqualTo(10);
			assertThat(saved.getSetReps()).isEqualTo("12|12|10|10|8|8|6|6|4|4");
		}

		@Test
		void shouldAcceptAnExerciseTypedByName() {
			Exercise typed = new Exercise(UUID.randomUUID(), "Incline Dumbbell Press", null, null, null, Instant.now());
			when(exerciseService.resolve(null, "incline dumbbell press")).thenReturn(typed);

			trainingPlanService.addExercise(day.getId(), new UpsertPlanExerciseRequest(null, "incline dumbbell press",
					null, null, List.of("10"), null, null, null));

			assertThat(day.getExercises()).singleElement()
					.satisfies(saved -> assertThat(saved.getExercise()).isSameAs(typed));
		}

		@Test
		void shouldAcceptASingleSet() {
			add("12", "", "", "");

			assertThat(day.getExercises().get(0).getSetCount()).isEqualTo(1);
			assertThat(day.getExercises().get(0).getReps()).isEqualTo("12");
		}

		@Test
		void shouldRefuseAGapBetweenSets() {
			assertThatThrownBy(() -> add("30", "", "20", ""))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("Set 2 boş");
			assertThat(day.getExercises()).isEmpty();
		}

		@Test
		void shouldRefuseAnExerciseWithNoRepsAtAll() {
			assertThatThrownBy(() -> add("", "", "", ""))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("Set 1");
		}

		@Test
		void shouldKeepTheOlderCountAndFreeTextShapeWorking() {
			trainingPlanService.addExercise(day.getId(),
					new UpsertPlanExerciseRequest(squat.getId(), 3, " 8-10 ", null, null, null));

			TrainingPlanExercise saved = day.getExercises().get(0);
			assertThat(saved.getSetCount()).isEqualTo(3);
			assertThat(saved.getReps()).isEqualTo("8-10");
			assertThat(saved.getSetReps()).isNull();
		}

		@Test
		void shouldReplaceThePerSetTargetsWhenEdited() {
			add("30", "25", "20");
			TrainingPlanExercise saved = day.getExercises().get(0);
			when(planExerciseRepository.findById(saved.getId())).thenReturn(Optional.of(saved));

			trainingPlanService.updateExercise(saved.getId(),
					new UpsertPlanExerciseRequest(squat.getId(), null, null, null, List.of("12", "10"), null, null, null));

			assertThat(saved.getSetCount()).isEqualTo(2);
			assertThat(saved.getSetReps()).isEqualTo("12|10");
		}
	}

	@Nested
	class DayLimits {

		private TrainingPlan planWithDays(int count) {
			TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, "Plan", null, true, Instant.now());
			for (int number = 1; number <= count; number++) {
				plan.getDays().add(new TrainingPlanDay(UUID.randomUUID(), plan, number, "Gün " + number, null));
			}
			org.mockito.Mockito.lenient().when(planRepository.findById(plan.getId())).thenReturn(Optional.of(plan));
			return plan;
		}

		@Test
		void shouldAllowUpToSevenDays() {
			TrainingPlan plan = planWithDays(6);

			trainingPlanService.addDay(plan.getId(), new UpsertPlanDayRequest("Gün 7", null));

			assertThat(plan.getDays()).hasSize(7);
		}

		@Test
		void shouldRefuseAnEighthDay() {
			TrainingPlan plan = planWithDays(7);

			assertThatThrownBy(() -> trainingPlanService.addDay(plan.getId(), new UpsertPlanDayRequest("Gün 8", null)))
					.isInstanceOf(BadRequestException.class).hasMessageContaining("en fazla 7");
			assertThat(plan.getDays()).hasSize(7);
		}

		@Test
		void shouldRefuseToDeleteTheLastDay() {
			TrainingPlan plan = planWithDays(1);
			TrainingPlanDay only = plan.getDays().get(0);
			when(dayRepository.findById(only.getId())).thenReturn(Optional.of(only));

			assertThatThrownBy(() -> trainingPlanService.deleteDay(only.getId()))
					.isInstanceOf(BadRequestException.class).hasMessageContaining("en az 1");
			assertThat(plan.getDays()).hasSize(1);
		}

		@Test
		void shouldDeleteADayWhenOthersRemain() {
			TrainingPlan plan = planWithDays(2);
			TrainingPlanDay second = plan.getDays().get(1);
			when(dayRepository.findById(second.getId())).thenReturn(Optional.of(second));

			trainingPlanService.deleteDay(second.getId());

			assertThat(plan.getDays()).hasSize(1);
		}
	}

	@Nested
	class Activation {

		@Test
		void shouldLeaveOnlyOnePlanActive() {
			TrainingPlan older = new TrainingPlan(UUID.randomUUID(), member, "Eski", null, true, Instant.now());
			TrainingPlan newer = new TrainingPlan(UUID.randomUUID(), member, "Yeni", null, false, Instant.now());
			when(planRepository.findById(newer.getId())).thenReturn(Optional.of(newer));
			when(planRepository.findAllByMemberIdOrderByCreatedAtDesc(member.getId()))
					.thenReturn(List.of(newer, older));

			trainingPlanService.activatePlan(newer.getId());

			assertThat(newer.isActive()).isTrue();
			assertThat(older.isActive()).isFalse();
		}

		@Test
		void shouldRefuseToActivateATemplate() {
			TrainingPlan template = templateWithOneExercise();
			when(planRepository.findById(template.getId())).thenReturn(Optional.of(template));

			assertThatThrownBy(() -> trainingPlanService.activatePlan(template.getId()))
					.isInstanceOf(BadRequestException.class)
					.hasMessageContaining("Şablonlar aktifleştirilemez");
		}
	}

	@Nested
	class Editing {

		@Test
		void shouldNumberDaysAndExercisesInOrder() {
			TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, "Plan", null, true, Instant.now());
			when(planRepository.findById(plan.getId())).thenReturn(Optional.of(plan));

			trainingPlanService.addDay(plan.getId(), new UpsertPlanDayRequest("Gün 1", null));
			trainingPlanService.addDay(plan.getId(), new UpsertPlanDayRequest("Gün 2", null));

			assertThat(plan.getDays()).extracting(TrainingPlanDay::getDayOrder).containsExactly(1, 2);

			TrainingPlanDay first = plan.getDays().get(0);
			when(dayRepository.findById(first.getId())).thenReturn(Optional.of(first));
			when(exerciseService.resolve(squat.getId(), null)).thenReturn(squat);

			trainingPlanService.addExercise(first.getId(),
					new UpsertPlanExerciseRequest(squat.getId(), 3, " 8-10 ", null, null, null));

			assertThat(first.getExercises()).singleElement().satisfies(exercise -> {
				assertThat(exercise.getDisplayOrder()).isEqualTo(1);
				assertThat(exercise.getReps()).isEqualTo("8-10");
			});
		}

		@Test
		void shouldRemoveRecordedSessionsBeforeDeletingThePlanTheyPointAt() {
			TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, "Plan", null, true, Instant.now());
			TrainingPlanDay day = new TrainingPlanDay(UUID.randomUUID(), plan, 1, "Gün 1", null);
			plan.getDays().add(day);
			when(planRepository.findById(plan.getId())).thenReturn(Optional.of(plan));

			trainingPlanService.deletePlan(plan.getId());

			verify(workoutLogRepository).deleteAllByDayIdIn(List.of(day.getId()));
			verify(planRepository).delete(plan);
		}

		@Test
		void shouldNotTouchLogsWhenThePlanHasNoDays() {
			TrainingPlan plan = new TrainingPlan(UUID.randomUUID(), member, "Boş", null, true, Instant.now());
			when(planRepository.findById(plan.getId())).thenReturn(Optional.of(plan));

			trainingPlanService.deletePlan(plan.getId());

			verify(workoutLogRepository, never()).deleteAllByDayIdIn(any());
			verify(planRepository).delete(plan);
		}
	}
}
