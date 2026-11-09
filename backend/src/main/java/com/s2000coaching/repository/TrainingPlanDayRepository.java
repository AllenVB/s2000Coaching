package com.s2000coaching.repository;

import com.s2000coaching.domain.TrainingPlanDay;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingPlanDayRepository extends JpaRepository<TrainingPlanDay, UUID> {

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update TrainingPlanDay d set d.dayOrder = :order where d.id = :id")
	int reorder(@Param("id") UUID id, @Param("order") int order);
}
