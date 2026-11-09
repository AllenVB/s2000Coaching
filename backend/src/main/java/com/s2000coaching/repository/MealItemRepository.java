package com.s2000coaching.repository;

import com.s2000coaching.domain.MealItem;
import java.util.UUID;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.s2000coaching.domain.Meal;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MealItemRepository extends JpaRepository<MealItem, UUID> {

	/** Puts an item in {@code meal} at {@code order}; a bulk update, so a move between meals is not an orphan delete. */
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("update MealItem i set i.meal = :meal, i.displayOrder = :order where i.id = :id")
	int place(@Param("id") UUID id, @Param("meal") Meal meal, @Param("order") int order);
}
