package com.s2000coaching.repository;

import com.s2000coaching.domain.MealPhoto;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MealPhotoRepository extends JpaRepository<MealPhoto, UUID> {

	List<MealPhoto> findAllByMemberIdOrderByEatenOnDescCreatedAtDesc(UUID memberId);

	long countByMemberIdAndEatenOn(UUID memberId, LocalDate eatenOn);

	List<MealPhoto> findAllByEatenOnBefore(LocalDate cutoff);

	void deleteAllByMemberId(UUID memberId);
}
