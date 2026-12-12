package com.s2000coaching.repository;

import com.s2000coaching.domain.WorkoutLog;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WorkoutLogRepository extends JpaRepository<WorkoutLog, UUID> {

	Optional<WorkoutLog> findByMemberIdAndDayIdAndPerformedOn(UUID memberId, UUID dayId, LocalDate performedOn);

	List<WorkoutLog> findAllByMemberIdOrderByPerformedOnDesc(UUID memberId);

	/**
	 * The member's most recent session of each of the given plan days, with its sets, in one
	 * query. At most one per day: a session is unique per (member, day, date).
	 */
	@Query("""
			select distinct w from WorkoutLog w left join fetch w.sets
			where w.member.id = :memberId and w.day.id in :dayIds
			  and w.performedOn = (select max(x.performedOn) from WorkoutLog x
			                       where x.member.id = w.member.id and x.day.id = w.day.id)
			""")
	List<WorkoutLog> findLatestPerDay(@Param("memberId") UUID memberId, @Param("dayIds") Collection<UUID> dayIds);

	void deleteAllByMemberId(UUID memberId);

	/** Logs point at plan days, so they must go before the days that own them. */
	void deleteAllByDayIdIn(List<UUID> dayIds);

	/** Newest session per member, in one pass: the attention panel must not query per member. */
	@Query("select w.member.id, max(w.performedOn) from WorkoutLog w group by w.member.id")
	List<Object[]> latestPerformedOnPerMember();

	long countByPerformedOnGreaterThanEqual(java.time.LocalDate from);

	/**
	 * The newest sessions of every member, for the coach's activity panel. Ordered by when the
	 * member last saved, not when the session was first created, so a corrected session comes
	 * back to the top instead of staying buried where it was. Two steps on purpose: a limit
	 * cannot be applied to a query that fetches a collection without Hibernate paging the rows
	 * in memory, so the ids are taken first and the sets loaded for exactly those.
	 */
	@Query("select w.id from WorkoutLog w order by w.updatedAt desc")
	List<UUID> findRecentIds(Pageable pageable);

	@Query("""
			select distinct w from WorkoutLog w
			  join fetch w.member
			  join fetch w.day
			  left join fetch w.sets s
			  left join fetch s.planExercise pe
			  left join fetch pe.exercise
			where w.id in :ids
			""")
	List<WorkoutLog> findAllWithSetsByIdIn(@Param("ids") Collection<UUID> ids);

	@Query("select count(w) from WorkoutLog w where w.member.id = :memberId and w.performedOn >= :from")
	long countSince(@Param("memberId") UUID memberId, @Param("from") LocalDate from);

	/** The day of every workout from {@code from} on, one entry per workout, to count workouts per week. */
	@Query("select w.performedOn from WorkoutLog w where w.member.id = :memberId and w.performedOn >= :from")
	List<LocalDate> performedOnSince(@Param("memberId") UUID memberId, @Param("from") LocalDate from);

	/** Workouts per member from {@code from} to {@code to}, both days included, for the coach's weekly report. */
	@Query("select w.member.id, count(w) from WorkoutLog w where w.performedOn between :from and :to group by w.member.id")
	List<Object[]> countPerMemberBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);
}
