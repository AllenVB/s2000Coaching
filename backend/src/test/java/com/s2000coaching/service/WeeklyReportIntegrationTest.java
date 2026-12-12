package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.CheckIn;
import com.s2000coaching.domain.Measurement;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.repository.CheckInRepository;
import com.s2000coaching.repository.MeasurementRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest;
import com.s2000coaching.web.dto.SaveWorkoutLogRequest.SetEntry;
import com.s2000coaching.web.dto.UpsertExerciseRequest;
import com.s2000coaching.web.dto.UpsertPlanExerciseRequest;
import com.s2000coaching.web.dto.UpsertTrainingPlanRequest;
import com.s2000coaching.web.dto.WeeklyReportResponse;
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
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Against the real schema: the report's grouped queries count a member's workouts in the week only, read the active
 * plan's days, the week's check-in and weights, and find a record through set → plan exercise → exercise.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class WeeklyReportIntegrationTest {

	@Autowired
	private ExerciseService exerciseService;
	@Autowired
	private TrainingPlanService trainingPlanService;
	@Autowired
	private WorkoutLogService workoutLogService;
	@Autowired
	private WeeklyReportService weeklyReportService;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private MeasurementRepository measurementRepository;
	@Autowired
	private CheckInRepository checkInRepository;
	@Autowired
	private TransactionTemplate transactions;
	@Autowired
	private Clock clock;

	private Member newMember() {
		Member member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Rapor Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		return memberRepository.save(member);
	}

	@Test
	void shouldReportTheWeeksWorkoutsCheckInWeightAndRecords() {
		Member member = newMember();
		var bench = exerciseService.create(new UpsertExerciseRequest("Bench " + UUID.randomUUID(), MuscleGroup.GOGUS,
				null, null, null));
		var plan = trainingPlanService.createForMember(member.getId(), new UpsertTrainingPlanRequest("Plan", null), null,
				false);
		UUID dayId = plan.days().get(0).id();
		plan = trainingPlanService.addExercise(dayId,
				new UpsertPlanExerciseRequest(bench.id(), null, null, null, List.of("8-10", "8-10"), null, null, null));
		UUID planExerciseId = plan.days().get(0).exercises().get(0).id();
		int planDays = plan.days().size();

		// The last finished week, so every date is in the past.
		LocalDate monday = WeeklyReportCalculator.defaultWeek(LocalDate.now(clock));
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, monday.minusDays(7), null, List.of(
				new SetEntry(planExerciseId, 1, 10, new BigDecimal("60"), null))));
		workoutLogService.save(member, new SaveWorkoutLogRequest(dayId, monday.plusDays(2), null, List.of(
				new SetEntry(planExerciseId, 1, 10, new BigDecimal("62.5"), null),
				new SetEntry(planExerciseId, 2, 15, new BigDecimal("80"), null))));
		transactions.executeWithoutResult(status -> {
			measurementRepository.save(new Measurement(UUID.randomUUID(), member, monday.minusDays(5), new BigDecimal("84.0"), Instant.now()));
			measurementRepository.save(new Measurement(UUID.randomUUID(), member, monday.plusDays(4), new BigDecimal("83.4"), Instant.now()));
			CheckIn checkIn = new CheckIn(UUID.randomUUID(), member, monday, Instant.now());
			checkIn.fill(3, 3, 3, 3, null, null, Instant.now());
			checkInRepository.save(checkIn);
		});

		WeeklyReportResponse report = weeklyReportService.forWeek(monday.plusDays(3));

		assertThat(report.weekStart()).isEqualTo(monday);
		var row = report.rows().stream().filter(entry -> entry.memberId().equals(member.getId())).findFirst().orElseThrow();
		assertThat(row.workouts()).isEqualTo(1);
		assertThat(row.plannedDays()).isEqualTo(planDays);
		assertThat(row.checkInSent()).isTrue();
		assertThat(row.weightKg()).isEqualByComparingTo("83.4");
		assertThat(row.weightChangeKg()).isEqualByComparingTo("-0.6");
		// 62.5 x 10 beats last week's 60 x 10; the 15-rep set does not count.
		assertThat(row.records()).isEqualTo(1);
		assertThat(row.lastWorkoutOn()).isEqualTo(monday.plusDays(2));
	}
}
