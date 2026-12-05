package com.s2000coaching.service;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleShares;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.ExerciseRepository;
import com.s2000coaching.repository.ExerciseSetCount;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.SetLogRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.MuscleLoadResponse;
import com.s2000coaching.web.dto.MuscleLoadResponse.MuscleSets;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * How hard each muscle was worked over the last days, for the muscle map ("effective sets"): every recorded set with
 * at least one rep counts 1 for the muscle with the largest share of its exercise and, for every other muscle, its
 * share over that largest one — a bench press set of chest 60 · front delt 20 · triceps 20 is 1 chest set and a
 * third of a set for each helper.
 */
@Service
public class MuscleLoadService {

	public static final int MIN_DAYS = 1;
	public static final int MAX_DAYS = 90;

	private final SetLogRepository setLogs;
	private final WorkoutLogRepository workoutLogs;
	private final ExerciseRepository exercises;
	private final MemberRepository members;
	private final Clock clock;

	public MuscleLoadService(SetLogRepository setLogs, WorkoutLogRepository workoutLogs, ExerciseRepository exercises,
			MemberRepository members, Clock clock) {
		this.setLogs = setLogs;
		this.workoutLogs = workoutLogs;
		this.exercises = exercises;
		this.members = members;
		this.clock = clock;
	}

	/** For the coach: the student must exist. */
	@Transactional(readOnly = true)
	public MuscleLoadResponse forStudent(UUID memberId, int days) {
		if (!members.existsById(memberId)) {
			throw new NotFoundException("Öğrenci bulunamadı.");
		}
		return forMember(memberId, days);
	}

	@Transactional(readOnly = true)
	public MuscleLoadResponse forMember(UUID memberId, int days) {
		if (days < MIN_DAYS || days > MAX_DAYS) {
			throw new BadRequestException("Gün sayısı %d ile %d arasında olmalı.".formatted(MIN_DAYS, MAX_DAYS));
		}
		LocalDate to = LocalDate.now(clock);
		LocalDate from = to.minusDays(days - 1L);
		List<ExerciseSetCount> counts = setLogs.setsPerExerciseSince(memberId, from);
		Map<UUID, Exercise> byId = exercises.findAllById(counts.stream().map(ExerciseSetCount::exerciseId).toList())
				.stream()
				.collect(Collectors.toMap(Exercise::getId, Function.identity()));

		Map<Muscle, Double> sets = new EnumMap<>(Muscle.class);
		Arrays.stream(Muscle.values()).forEach(muscle -> sets.put(muscle, 0.0));
		for (ExerciseSetCount count : counts) {
			Exercise exercise = byId.get(count.exerciseId());
			if (exercise == null) {
				continue;
			}
			Map<Muscle, Integer> shares = exercise.effectiveMuscles();
			double largest = MuscleShares.largest(shares);
			shares.forEach((muscle, share) -> sets.merge(muscle, count.sets() * share / largest, Double::sum));
		}

		List<MuscleSets> muscles = sets.entrySet().stream()
				.map(entry -> new MuscleSets(entry.getKey(), entry.getValue()))
				.sorted(Comparator.comparingDouble(MuscleSets::sets).reversed()
						.thenComparing(entry -> entry.muscle().ordinal()))
				.toList();
		return new MuscleLoadResponse(days, from, to, workoutLogs.countSince(memberId, from), muscles);
	}
}
