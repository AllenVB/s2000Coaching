package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.repository.ExerciseRecordRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.service.TrainingStatsCalculator.ProgressPoint;
import com.s2000coaching.web.dto.ExerciseRecordResponse;
import com.s2000coaching.web.dto.ExerciseResponse;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest.SetEntry;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import com.s2000coaching.web.dto.UpsertExerciseRequest;
import com.s2000coaching.web.dto.UpsertPlanDayRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.yaml.snakeyaml.Yaml;

/**
 * Against the real schema: a member's progress stays when the programme it was lifted in is changed or deleted,
 * follows corrections of the workout itself, and goes with the member.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class ExerciseRecordIntegrationTest {

	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private TrainingPlanService planService;
	@Autowired
	private WorkoutLogService workoutLogService;
	@Autowired
	private TrainingStatsService statsService;
	@Autowired
	private ExerciseRecordService recordService;
	@Autowired
	private MemberService memberService;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private ExerciseRecordRepository recordRepository;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private Clock clock;

	private Member member;
	private ExerciseResponse bench;
	private TrainingPlanResponse plan;
	private UUID dayId;
	private UUID planExerciseId;
	private LocalDate today;

	@BeforeEach
	void setUp() {
		today = LocalDate.now(clock);
		Member fresh = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Gelişim Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		fresh.assignMemberNumber(ThreadLocalRandom.current().nextInt(100_000, 999_999));
		member = memberRepository.save(fresh);
		bench = exercise("Bench");
		plan = newPlan("Eski program");
		dayId = plan.days().get(0).id();
		planExerciseId = addTo(dayId, bench);
	}

	private ExerciseResponse exercise(String name) {
		return exerciseService.create(new UpsertExerciseRequest(name + " " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null));
	}

	private TrainingPlanResponse newPlan(String name) {
		return planService.createForMember(member.getId(), new UpsertTrainingPlanRequest(name, null), null, false);
	}

	private UUID addTo(UUID day, ExerciseResponse exercise) {
		return planService.addExercise(day, prescribe(exercise)).days().stream()
				.filter(entry -> entry.id().equals(day)).findFirst().orElseThrow()
				.exercises().getLast().id();
	}

	private static UpsertPlanExerciseRequest prescribe(ExerciseResponse exercise) {
		return new UpsertPlanExerciseRequest(exercise.id(), null, null, null, List.of("8", "8"), null, null, null);
	}

	private static SetEntry set(UUID planExercise, int number, String kg, int reps) {
		return new SetEntry(planExercise, number, reps, kg == null ? null : new BigDecimal(kg), null);
	}

	private UUID log(UUID day, LocalDate on, SetEntry... sets) {
		return workoutLogService.save(member, new SaveWorkoutLogRequest(day, on, null, List.of(sets))).id();
	}

	private List<ProgressPoint> progressOf(ExerciseResponse exercise) {
		return statsService.forMember(member.getId()).exercises().stream()
				.filter(entry -> entry.exerciseId().equals(exercise.id()))
				.findFirst().map(TrainingStatsCalculator.ExerciseStats::progress).orElse(List.of());
	}

	@Nested
	class WhenTheProgrammeChanges {

		@Test
		void shouldJoinTheDeletedPlansProgressWithTheNewPlans() {
			log(dayId, today.minusDays(20), set(planExerciseId, 1, "80", 8), set(planExerciseId, 2, "100", 5));
			TrainingPlanResponse next = newPlan("Yeni program");
			planService.deletePlan(plan.id());
			UUID newDay = next.days().get(0).id();
			UUID newBench = addTo(newDay, bench);
			log(newDay, today, set(newBench, 1, "102.5", 5));

			assertThat(workoutLogService.listLogs(member.getId())).hasSize(1);
			assertThat(progressOf(bench)).satisfiesExactly(
					old -> {
						assertThat(old.on()).isEqualTo(today.minusDays(20));
						assertThat(old.weightKg()).isEqualByComparingTo("100");
						assertThat(old.reps()).isEqualTo(5);
						assertThat(old.estimatedOneRepMaxKg()).isEqualByComparingTo("116.7");
						assertThat(old.dayName()).isEqualTo("Gün 1");
					},
					current -> assertThat(current.estimatedOneRepMaxKg()).isEqualByComparingTo("119.6"));
		}

		@Test
		void shouldKeepTheProgressWhenTheExerciseIsTakenOutOfTheDay() {
			UUID other = addTo(dayId, exercise("Row"));
			log(dayId, today, set(planExerciseId, 1, "100", 5), set(other, 1, "60", 8));
			planService.deleteExercise(planExerciseId);
			// The member corrects the same workout afterwards; it no longer has the bench press in it.
			log(dayId, today, set(other, 1, "62.5", 8));

			assertThat(progressOf(bench)).singleElement()
					.satisfies(point -> assertThat(point.weightKg()).isEqualByComparingTo("100"));
		}

		@Test
		void shouldNotHandTheProgressToTheExerciseThatReplacesIt() {
			log(dayId, today, set(planExerciseId, 1, "100", 5));
			ExerciseResponse incline = exercise("Incline");
			planService.updateExercise(planExerciseId, prescribe(incline));

			assertThat(progressOf(bench)).hasSize(1);
			assertThat(progressOf(incline)).isEmpty();
		}

		@Test
		void shouldKeepTheProgressWhenTheDayOrTheMembersOwnProgrammeIsDeleted() {
			log(dayId, today.minusDays(1), set(planExerciseId, 1, "100", 5));
			planService.addDay(plan.id(), new UpsertPlanDayRequest("Gün 2", null));
			planService.deleteDay(dayId);
			TrainingPlanResponse own = planService.createOwnPlan(member, new UpsertTrainingPlanRequest("Benim", null));
			UUID ownDay = own.days().get(0).id();
			UUID ownBench = planService.addOwnExercise(member, ownDay, prescribe(bench)).days().get(0).exercises().get(0).id();
			log(ownDay, today, set(ownBench, 1, "105", 5));
			planService.deleteOwnPlan(member, own.id());

			assertThat(progressOf(bench)).extracting(ProgressPoint::on).containsExactly(today.minusDays(1), today);
		}

		@Test
		void shouldRefuseToDeleteACatalogueExerciseThatHasProgress() {
			log(dayId, today, set(planExerciseId, 1, "100", 5));
			planService.deletePlan(plan.id());

			assertThatThrownBy(() -> exerciseService.delete(bench.id())).isInstanceOf(ConflictException.class)
					.hasMessageContaining("gelişim kaydı");
		}
	}

	@Nested
	class WhenTheWorkoutIsCorrected {

		@Test
		void shouldFollowTheCorrectionDownwardsToo() {
			log(dayId, today, set(planExerciseId, 1, "800", 5));
			log(dayId, today, set(planExerciseId, 1, "80", 5));

			assertThat(progressOf(bench)).singleElement()
					.satisfies(point -> assertThat(point.weightKg()).isEqualByComparingTo("80"));
		}

		@Test
		void shouldDropTheRecordWhenTheSetsOrTheWorkoutAreRemoved() {
			log(dayId, today.minusDays(1), set(planExerciseId, 1, "80", 5));
			log(dayId, today.minusDays(1), set(planExerciseId, 1, null, 5));
			UUID deleted = log(dayId, today, set(planExerciseId, 1, "90", 5));
			workoutLogService.deleteOwn(member, deleted);

			assertThat(progressOf(bench)).isEmpty();
		}
	}

	@Test
	void shouldEraseTheRecordsWithTheMember() {
		log(dayId, today, set(planExerciseId, 1, "100", 5));

		memberService.deleteMember(member.getId());

		assertThat(recordRepository.findAllOfMember(member.getId())).isEmpty();
		assertThat(memberRepository.existsById(member.getId())).isFalse();
	}

	/** The migration's copy of the sets logged before this table existed picks the same sets as saving does. */
	@Test
	void shouldCopyOldLogsTheWayTheyWouldBeSavedNow() throws IOException {
		UUID row = addTo(dayId, exercise("Row"));
		UUID raise = addTo(dayId, exercise("Raise"));
		UUID plank = addTo(dayId, exercise("Plank"));
		log(dayId, today.minusDays(2), set(planExerciseId, 1, "100", 1), set(planExerciseId, 2, "92.5", 7),
				set(planExerciseId, 3, "60", 20), set(row, 1, "62.25", 12), set(row, 2, "70", 8),
				set(raise, 1, "12.5", 15), set(raise, 2, "10", 25), set(plank, 1, null, 60));
		log(dayId, today, set(planExerciseId, 1, "117.75", 11), set(row, 1, "80", 0));
		List<ExerciseRecordResponse> saved = recordService.list(member.getId());
		assertThat(saved).hasSize(4);

		// Every other test's rows go too: the copy covers the whole table, as on the day it runs.
		jdbc.update("delete from exercise_record");
		jdbc.execute(backfillSql());

		assertThat(recordService.list(member.getId())).usingRecursiveFieldByFieldElementComparator()
				.containsExactlyInAnyOrderElementsOf(saved);
	}

	@SuppressWarnings("unchecked")
	private static String backfillSql() throws IOException {
		try (InputStream file = ExerciseRecordIntegrationTest.class
				.getResourceAsStream("/db/changelog/083-exercise-records.yaml")) {
			Map<String, Object> root = new Yaml().load(file);
			var changeSet = (Map<String, Object>) ((List<Map<String, Object>>) root.get("databaseChangeLog")).get(0).get("changeSet");
			return ((List<Map<String, Map<String, String>>>) changeSet.get("changes")).stream()
					.filter(change -> change.containsKey("sql"))
					.map(change -> change.get("sql").get("sql"))
					.findFirst().orElseThrow();
		}
	}
}
