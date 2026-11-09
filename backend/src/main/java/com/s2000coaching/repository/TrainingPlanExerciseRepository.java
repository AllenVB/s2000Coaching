package com.s2000coaching.repository;

import com.s2000coaching.domain.TrainingPlanExercise;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.s2000coaching.domain.TrainingPlanDay;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingPlanExerciseRepository extends JpaRepository<TrainingPlanExercise, UUID> {

	boolean existsByExerciseId(UUID exerciseId);

	/** Puts an exercise in {@code day} at {@code order}; a bulk update, so a move between days is not an orphan delete. */
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update TrainingPlanExercise e set e.day = :day, e.displayOrder = :order where e.id = :id")
	int place(@Param("id") UUID id, @Param("day") TrainingPlanDay day, @Param("order") int order);
}
