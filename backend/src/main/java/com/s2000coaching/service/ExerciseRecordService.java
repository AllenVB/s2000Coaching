package com.s2000coaching.service;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.ExerciseRecord;
import com.s2000coaching.domain.SetLog;
import com.s2000coaching.domain.TrainingPlanExercise;
import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.repository.ExerciseRecordRepository;
import com.s2000coaching.service.TrainingStatsCalculator.Best;
import com.s2000coaching.service.TrainingStatsCalculator.SetFact;
import com.s2000coaching.web.dto.ExerciseRecordResponse;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Keeps each workout's strongest set per exercise apart from the programme: the plan's days, exercises and logged
 * sets go when a plan is changed or deleted, these stay.
 */
@Service
public class ExerciseRecordService implements MemberDataEraser {

	private final ExerciseRecordRepository repository;

	public ExerciseRecordService(ExerciseRecordRepository repository) {
		this.repository = repository;
	}

	/**
	 * Brings the workout's records in line with the sets it has now. Only for the exercises its day still holds: a
	 * record of one the coach has since taken out of the day is not something this save can speak for, so it stays.
	 */
	@Transactional
	public void sync(WorkoutLog log) {
		Map<UUID, Exercise> inDay = new LinkedHashMap<>();
		for (TrainingPlanExercise planExercise : log.getDay().getExercises()) {
			inDay.put(planExercise.getExercise().getId(), planExercise.getExercise());
		}
		Map<UUID, List<SetFact>> sets = new HashMap<>();
		for (SetLog set : log.getSets()) {
			Exercise exercise = set.getPlanExercise().getExercise();
			sets.computeIfAbsent(exercise.getId(), id -> new ArrayList<>()).add(new SetFact(exercise.getId(),
					exercise.getName(), null, log.getPerformedOn(), set.getReps(), set.getWeightKg(), set.getRpe()));
		}
		Map<UUID, ExerciseRecord> kept = new HashMap<>();
		repository.findAllBySourceLogId(log.getId()).forEach(record -> kept.put(record.getExercise().getId(), record));

		inDay.forEach((exerciseId, exercise) -> {
			Best best = TrainingStatsCalculator.sessionBest(sets.getOrDefault(exerciseId, List.of()));
			ExerciseRecord record = kept.get(exerciseId);
			if (best == null) {
				if (record != null) {
					repository.delete(record);
				}
			} else if (record != null) {
				// Changed in place: a delete and an insert in one flush would meet on the unique constraint.
				record.correct(best.weightKg(), best.reps(), best.estimatedOneRepMaxKg());
			} else {
				repository.save(new ExerciseRecord(UUID.randomUUID(), log, exercise, best.weightKg(), best.reps(),
						best.estimatedOneRepMaxKg(), Instant.now()));
			}
		});
	}

	/** The member deleted the workout itself: it was a mistake, so its records go too. */
	@Transactional
	public void forget(UUID workoutLogId) {
		repository.deleteAllBySourceLogId(workoutLogId);
	}

	@Transactional(readOnly = true)
	public List<ExerciseRecordResponse> list(UUID memberId) {
		return repository.findAllOfMember(memberId).stream().map(ExerciseRecordResponse::from).toList();
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteAllByMemberId(memberId);
	}
}
