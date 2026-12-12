package com.s2000coaching.repository;

import com.s2000coaching.domain.SetLog;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SetLogRepository extends JpaRepository<SetLog, UUID> {

	void deleteAllByPlanExerciseId(UUID planExerciseId);

	/**
	 * One row per exercise and session, oldest first, in a single query: the weight strip needs
	 * every session's top weight, and loading the sessions to find it costs one query per session.
	 */
	@Query("""
			select new com.s2000coaching.repository.SessionTopWeight(s.planExercise.id, w.performedOn, max(s.weightKg))
			from SetLog s join s.workoutLog w
			where w.member.id = :memberId and s.planExercise.id in :planExerciseIds
			group by s.planExercise.id, w.performedOn
			order by w.performedOn asc
			""")
	List<SessionTopWeight> topWeightPerSession(@Param("memberId") UUID memberId,
			@Param("planExerciseIds") Collection<UUID> planExerciseIds);

	/**
	 * Sets with at least one rep, per catalogue exercise and workout day, from {@code from} on: what the muscle map
	 * counts, by day so it can tell when a muscle was last worked and how each week went.
	 */
	@Query("""
			select new com.s2000coaching.repository.ExerciseDaySetCount(pe.exercise.id, w.performedOn, count(s))
			from SetLog s join s.workoutLog w join s.planExercise pe
			where w.member.id = :memberId and w.performedOn >= :from and s.reps > 0
			group by pe.exercise.id, w.performedOn
			""")
	List<ExerciseDaySetCount> setsPerExerciseAndDaySince(@Param("memberId") UUID memberId,
			@Param("from") LocalDate from);

	/**
	 * Per member and exercise, the best estimated one-rep max (Epley; a single counts as its weight) before
	 * {@code from} and from {@code from} to {@code to}: a higher second figure is a new record that week. Sets of
	 * more than 12 reps and sets without weight are left out, as in {@code TrainingStatsCalculator}.
	 */
	@Query("""
			select w.member.id, pe.exercise.id,
			  max(case when w.performedOn < :from then
			    (case when s.reps = 1 then s.weightKg else s.weightKg * (1 + s.reps / 30.0) end) end),
			  max(case when w.performedOn >= :from then
			    (case when s.reps = 1 then s.weightKg else s.weightKg * (1 + s.reps / 30.0) end) end)
			from SetLog s join s.workoutLog w join s.planExercise pe
			where w.performedOn <= :to and s.reps between 1 and 12 and s.weightKg > 0
			group by w.member.id, pe.exercise.id
			""")
	List<Object[]> bestOneRepMaxBeforeAndBetween(@Param("from") LocalDate from,
			@Param("to") LocalDate to);
}
