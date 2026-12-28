package com.s2000coaching.service;

import com.s2000coaching.domain.SetLog;
import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.repository.ExerciseRecordRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.service.TrainingStatsCalculator.RecordFact;
import com.s2000coaching.service.TrainingStatsCalculator.SetFact;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Personal records, weekly volume and next-session suggestions from a member's logged sets. */
@Service
public class TrainingStatsService {

	private final WorkoutLogRepository workoutLogRepository;
	private final ExerciseRecordRepository recordRepository;
	private final MemberService memberService;
	private final Clock clock;

	public TrainingStatsService(WorkoutLogRepository workoutLogRepository, ExerciseRecordRepository recordRepository,
			MemberService memberService, Clock clock) {
		this.workoutLogRepository = workoutLogRepository;
		this.recordRepository = recordRepository;
		this.memberService = memberService;
		this.clock = clock;
	}

	@Transactional(readOnly = true)
	public TrainingStatsCalculator.Result forMember(UUID memberId) {
		List<SetFact> facts = new ArrayList<>();
		for (WorkoutLog log : workoutLogRepository.findAllByMemberIdOrderByPerformedOnDesc(memberId)) {
			for (SetLog set : log.getSets()) {
				var planExercise = set.getPlanExercise();
				var exercise = planExercise.getExercise();
				String target = TrainingStatsCalculator.repTarget(planExercise.getReps(), planExercise.getSetReps(),
						planExercise.getSetTypes());
				facts.add(new SetFact(exercise.getId(), exercise.getName(), target,
						log.getPerformedOn(), set.getReps(), set.getWeightKg(), set.getRpe()));
			}
		}
		List<RecordFact> records = recordRepository.findAllOfMember(memberId).stream()
				.map(record -> new RecordFact(record.getExercise().getId(), record.getExercise().getName(),
						record.getDayName(), record.getPerformedOn(), record.getWeightKg(), record.getReps(),
						record.getOneRepMaxKg()))
				.toList();
		return TrainingStatsCalculator.calculate(facts, records, LocalDate.now(clock));
	}

	@Transactional(readOnly = true)
	public TrainingStatsCalculator.Result forMemberAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		return forMember(memberId);
	}
}
