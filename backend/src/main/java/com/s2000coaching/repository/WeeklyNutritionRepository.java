package com.s2000coaching.repository;

import com.s2000coaching.domain.WeeklyNutrition;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WeeklyNutritionRepository extends JpaRepository<WeeklyNutrition, UUID> {

	List<WeeklyNutrition> findAllByMemberIdOrderByWeekStartDesc(UUID memberId);

	Optional<WeeklyNutrition> findByMemberIdAndWeekStart(UUID memberId, LocalDate weekStart);

	void deleteAllByMemberId(UUID memberId);

	/** Newest week entered per member, in one pass — the attention panel must not query per member. */
	@Query("""
			select w.member.id, max(w.weekStart) from WeeklyNutrition w group by w.member.id
			""")
	List<Object[]> latestWeekStartPerMember();

	/** The next batch of weeks that have a photo, after {@code after} in id order. */
	@Query("""
			select new com.s2000coaching.repository.StoredFileRef(w.id, w.photoKey)
			from WeeklyNutrition w where w.photoKey is not null and w.id > :after order by w.id
			""")
	List<StoredFileRef> findPhotoFilesAfter(@Param("after") UUID after, Pageable batch);
}
