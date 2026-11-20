package com.s2000coaching.repository;

import com.s2000coaching.domain.DailyMood;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DailyMoodRepository extends JpaRepository<DailyMood, UUID> {

	Optional<DailyMood> findByMemberIdAndDay(UUID memberId, LocalDate day);

	List<DailyMood> findAllByMemberIdAndDayGreaterThanEqualOrderByDayAsc(UUID memberId, LocalDate from);

	/** Everyone's answers since {@code from}, in one pass for the attention panel: member id, day and the three scores. */
	@Query("select m.member.id, m.day, m.energy, m.sleep, m.motivation from DailyMood m where m.day >= :from")
	List<Object[]> recentForAll(@Param("from") LocalDate from);

	@Query("select distinct m.member.id from DailyMood m where m.day >= :from")
	List<UUID> findMemberIdsAnsweredSince(@Param("from") LocalDate from);

	List<DailyMood> findAllByMemberIdOrderByDayAsc(UUID memberId);

	void deleteAllByMemberId(UUID memberId);
}
