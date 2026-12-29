package com.s2000coaching.service;

import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.ExerciseRecordRepository;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MembershipRepository;
import com.s2000coaching.repository.NutritionPlanRepository;
import com.s2000coaching.repository.TrainingPlanRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.MemberOverviewResponse;
import com.s2000coaching.web.dto.StrengthReportResponse;
import com.s2000coaching.web.dto.StrengthReportResponse.Lift;
import com.s2000coaching.web.dto.StrengthReportResponse.Row;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The coach's views of the whole roster at once. Each figure is one grouped query, never one per member. */
@Service
public class CoachOverviewService {

	static final int MIN_DAYS = 7;
	static final int MAX_DAYS = 182;

	private final MemberRepository memberRepository;
	private final WorkoutLogRepository workoutLogRepository;
	private final MembershipRepository membershipRepository;
	private final TrainingPlanRepository trainingPlanRepository;
	private final NutritionPlanRepository nutritionPlanRepository;
	private final ExerciseRecordRepository recordRepository;
	private final Clock clock;

	public CoachOverviewService(MemberRepository memberRepository, WorkoutLogRepository workoutLogRepository,
			MembershipRepository membershipRepository, TrainingPlanRepository trainingPlanRepository,
			NutritionPlanRepository nutritionPlanRepository, ExerciseRecordRepository recordRepository, Clock clock) {
		this.memberRepository = memberRepository;
		this.workoutLogRepository = workoutLogRepository;
		this.membershipRepository = membershipRepository;
		this.trainingPlanRepository = trainingPlanRepository;
		this.nutritionPlanRepository = nutritionPlanRepository;
		this.recordRepository = recordRepository;
		this.clock = clock;
	}

	/** Every member, whatever their status: the list shows them all. */
	@Transactional(readOnly = true)
	public List<MemberOverviewResponse> members() {
		Map<UUID, LocalDate> lastWorkout = dates(workoutLogRepository.latestPerformedOnPerMember());
		Map<UUID, LocalDate> membershipEnd = dates(membershipRepository.latestEndPerMember());
		Set<UUID> training = new HashSet<>(trainingPlanRepository.findMemberIdsWithActivePlan());
		Set<UUID> nutrition = new HashSet<>(nutritionPlanRepository.findMemberIdsWithActivePlan());
		return memberRepository.findAllByOrderByCreatedAtDesc().stream()
				.map(member -> new MemberOverviewResponse(member.getId(), lastWorkout.get(member.getId()),
						membershipEnd.get(member.getId()), training.contains(member.getId()),
						nutrition.contains(member.getId())))
				.toList();
	}

	/** @param days the length of each of the two stretches compared, today included in the later one */
	@Transactional(readOnly = true)
	public StrengthReportResponse strength(int days) {
		if (days < MIN_DAYS || days > MAX_DAYS) {
			throw new BadRequestException("Dönem %d ile %d gün arasında olmalı.".formatted(MIN_DAYS, MAX_DAYS));
		}
		LocalDate to = LocalDate.now(clock);
		LocalDate recentFrom = to.minusDays(days - 1L);
		LocalDate previousFrom = recentFrom.minusDays(days);
		Map<UUID, List<Lift>> lifts = new HashMap<>();
		for (Object[] row : recordRepository.bestInTwoStretches(previousFrom, recentFrom, to)) {
			lifts.computeIfAbsent((UUID) row[0], id -> new ArrayList<>()).add(new Lift((UUID) row[1], (String) row[2],
					(BigDecimal) row[3], (BigDecimal) row[4], (LocalDate) row[5]));
		}
		List<Row> rows = memberRepository.findAllByStatusOrderByCreatedAtDesc(MemberStatus.ACTIVE).stream()
				.map(member -> new Row(member.getId(), member.getFullName(),
						lifts.getOrDefault(member.getId(), List.of())))
				.toList();
		return new StrengthReportResponse(days, previousFrom, recentFrom, to, rows);
	}

	private static Map<UUID, LocalDate> dates(List<Object[]> rows) {
		Map<UUID, LocalDate> dates = new HashMap<>();
		rows.forEach(row -> dates.put((UUID) row[0], (LocalDate) row[1]));
		return dates;
	}
}
