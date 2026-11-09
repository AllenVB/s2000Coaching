package com.s2000coaching.repository;

import com.s2000coaching.domain.Meal;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MealRepository extends JpaRepository<Meal, UUID> {

	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update Meal m set m.displayOrder = :order where m.id = :id")
	int reorder(@Param("id") UUID id, @Param("order") int order);
}
