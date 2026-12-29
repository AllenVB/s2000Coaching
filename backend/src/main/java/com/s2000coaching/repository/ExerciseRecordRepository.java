package com.s2000coaching.repository;

import com.s2000coaching.domain.ExerciseRecord;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExerciseRecordRepository extends JpaRepository<ExerciseRecord, UUID> {

	/** With their exercises, in one query; oldest first. */
	@Query("""
			select r from ExerciseRecord r join fetch r.exercise
			where r.member.id = :memberId order by r.performedOn asc, r.createdAt asc
			""")
	List<ExerciseRecord> findAllOfMember(@Param("memberId") UUID memberId);

	List<ExerciseRecord> findAllBySourceLogId(UUID sourceLogId);

	void deleteAllBySourceLogId(UUID sourceLogId);

	void deleteAllByMemberId(UUID memberId);

	boolean existsByExerciseId(UUID exerciseId);

	/**
	 * Per member and exercise, the best estimated one-rep max before {@code from} and from {@code from} to
	 * {@code to}: a higher second figure is a new record that week. Sets of more than 12 reps do not count as a
	 * record, as in {@code TrainingStatsCalculator}. Read from the records, so a deleted programme's bests still stand.
	 */
	@Query("""
			select r.member.id, r.exercise.id,
			  max(case when r.performedOn < :from then r.oneRepMaxKg end),
			  max(case when r.performedOn >= :from then r.oneRepMaxKg end)
			from ExerciseRecord r
			where r.performedOn <= :to and r.reps <= 12
			group by r.member.id, r.exercise.id
			""")
	List<Object[]> bestOneRepMaxBeforeAndBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

	/**
	 * Per member and exercise: the best estimated one-rep max from {@code from} until {@code middle}, the best from
	 * then to {@code to}, and the last day it was done. Sets of more than 12 reps do not count, as above.
	 */
	@Query("""
			select r.member.id, r.exercise.id, r.exercise.name,
			  max(case when r.performedOn < :middle then r.oneRepMaxKg end),
			  max(case when r.performedOn >= :middle then r.oneRepMaxKg end),
			  max(r.performedOn)
			from ExerciseRecord r
			where r.performedOn between :from and :to and r.reps <= 12
			group by r.member.id, r.exercise.id, r.exercise.name
			order by r.exercise.name asc
			""")
	List<Object[]> bestInTwoStretches(@Param("from") LocalDate from, @Param("middle") LocalDate middle,
			@Param("to") LocalDate to);
}
