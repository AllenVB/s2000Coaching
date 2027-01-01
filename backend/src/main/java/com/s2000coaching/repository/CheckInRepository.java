package com.s2000coaching.repository;

import com.s2000coaching.domain.CheckIn;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CheckInRepository extends JpaRepository<CheckIn, UUID> {

	List<CheckIn> findAllByMemberIdOrderByWeekStartDesc(UUID memberId);

	Optional<CheckIn> findByMemberIdAndWeekStart(UUID memberId, LocalDate weekStart);

	void deleteAllByMemberId(UUID memberId);

	/** Notes the coach has not answered, longest waiting first; a week without a note needs no answer. */
	@Query("select c from CheckIn c join fetch c.member where c.coachReply is null and c.note is not null order by c.updatedAt")
	List<CheckIn> findAllWaitingForReply();

	/** Members with a note the coach has not answered, for the attention panel. */
	@Query("select distinct c.member.id from CheckIn c where c.coachReply is null and c.note is not null")
	List<UUID> findMemberIdsWithUnansweredCheckIn();

	/** The newest week each member reported, in one pass for the reminder job. */
	@Query("select c.member.id, max(c.weekStart) from CheckIn c group by c.member.id")
	List<Object[]> latestWeekPerMember();

	@Query("select distinct c.member.id from CheckIn c where c.weekStart = :weekStart")
	List<UUID> findMemberIdsByWeekStart(@org.springframework.data.repository.query.Param("weekStart") LocalDate weekStart);

	long countByWeekStartGreaterThanEqual(java.time.LocalDate from);
}
