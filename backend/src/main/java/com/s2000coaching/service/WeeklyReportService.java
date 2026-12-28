package com.s2000coaching.service;

import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.CheckInRepository;
import com.s2000coaching.repository.ExerciseRecordRepository;
import com.s2000coaching.repository.MeasurementRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.service.WeeklyReportCalculator.Best;
import com.s2000coaching.service.WeeklyReportCalculator.MemberRef;
import com.s2000coaching.service.WeeklyReportCalculator.Weight;
import com.s2000coaching.web.dto.WeeklyReportResponse;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The coach's weekly report: per active member, the week's workouts against the plan, the check-in, the weight and
 * new records. Like the attention list, every figure is fetched once for the whole roster, never per member.
 */
@Service
public class WeeklyReportService {

	/** How far back a weight still counts as "the last one before the week" for the change. */
	private static final int WEIGHT_LOOKBACK_WEEKS = 8;

	private final MemberRepository memberRepository;
	private final WorkoutLogRepository workoutLogRepository;
	private final TrainingPlanRepository trainingPlanRepository;
	private final CheckInRepository checkInRepository;
	private final MeasurementRepository measurementRepository;
	private final ExerciseRecordRepository recordRepository;
	private final Clock clock;

	public WeeklyReportService(MemberRepository memberRepository, WorkoutLogRepository workoutLogRepository,
			TrainingPlanRepository trainingPlanRepository, CheckInRepository checkInRepository,
			MeasurementRepository measurementRepository, ExerciseRecordRepository recordRepository, Clock clock) {
		this.memberRepository = memberRepository;
		this.workoutLogRepository = workoutLogRepository;
		this.trainingPlanRepository = trainingPlanRepository;
		this.checkInRepository = checkInRepository;
		this.measurementRepository = measurementRepository;
		this.recordRepository = recordRepository;
		this.clock = clock;
	}

	/** @param day any day of the wanted week; null for the last finished week */
	@Transactional(readOnly = true)
	public WeeklyReportResponse forWeek(LocalDate day) {
		LocalDate today = LocalDate.now(clock);
		LocalDate monday = day == null ? WeeklyReportCalculator.defaultWeek(today) : WeeklyReportCalculator.weekStart(day);
		if (monday.isAfter(WeeklyReportCalculator.weekStart(today))) {
			throw new BadRequestException("Gelecek bir haftanın raporu olmaz.");
		}
		LocalDate sunday = monday.plusDays(6);

		List<MemberRef> members = memberRepository.findAllByStatusOrderByCreatedAtDesc(MemberStatus.ACTIVE).stream()
				.map(member -> new MemberRef(member.getId(), member.getFullName()))
				.toList();
		List<Weight> weights = measurementRepository.weightsBetween(monday.minusWeeks(WEIGHT_LOOKBACK_WEEKS), sunday)
				.stream()
				.map(row -> new Weight((UUID) row[0], (LocalDate) row[1], (BigDecimal) row[2]))
				.toList();
		List<Best> bests = recordRepository.bestOneRepMaxBeforeAndBetween(monday, sunday).stream()
				.map(row -> new Best((UUID) row[0], decimal(row[2]), decimal(row[3])))
				.toList();
		Map<UUID, LocalDate> lastWorkout = new HashMap<>();
		for (Object[] row : workoutLogRepository.latestPerformedOnPerMember()) {
			lastWorkout.put((UUID) row[0], (LocalDate) row[1]);
		}
		return WeeklyReportCalculator.build(monday, members, counts(workoutLogRepository.countPerMemberBetween(monday, sunday)),
				counts(trainingPlanRepository.activePlanDayCountPerMember()),
				new HashSet<>(checkInRepository.findMemberIdsByWeekStart(monday)), weights, bests, lastWorkout);
	}

	private static Map<UUID, Long> counts(List<Object[]> rows) {
		Map<UUID, Long> counts = new HashMap<>();
		rows.forEach(row -> counts.put((UUID) row[0], ((Number) row[1]).longValue()));
		return counts;
	}

	/** The database may answer the computed maximum as a double or a decimal. */
	private static BigDecimal decimal(Object value) {
		if (value == null) {
			return null;
		}
		return value instanceof BigDecimal decimal ? decimal : new BigDecimal(value.toString());
	}
}
