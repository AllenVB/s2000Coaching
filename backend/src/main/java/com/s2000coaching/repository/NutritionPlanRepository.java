package com.s2000coaching.repository;

import com.s2000coaching.domain.NutritionPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NutritionPlanRepository extends JpaRepository<NutritionPlan, UUID> {

	List<NutritionPlan> findAllByMemberIsNullOrderByNameAsc();

	List<NutritionPlan> findAllByMemberIdOrderByCreatedAtDesc(UUID memberId);

	Optional<NutritionPlan> findByMemberIdAndActiveTrue(UUID memberId);

	void deleteAllByMemberId(UUID memberId);

	@org.springframework.data.jpa.repository.Query("select p.member.id from NutritionPlan p where p.active = true and p.member is not null")
	List<UUID> findMemberIdsWithActivePlan();

	/** (member id, training-day target, rest-day target) of every member's active plan. */
	@org.springframework.data.jpa.repository.Query("select p.member.id, p.targetCalories, p.restTargetCalories from NutritionPlan p where p.active = true and p.member is not null")
	List<Object[]> activeCalorieTargets();

	/** Members' active plans they have not been told about yet. */
	List<NutritionPlan> findAllByNoticePendingTrueAndActiveTrueAndMemberIsNotNull();

	/** Takes the notice for sending; 0 when it was taken already or the plan is no longer the active one. */
	@Modifying
	@Query("update NutritionPlan p set p.noticePending = false where p.id = :id and p.noticePending = true and p.active = true")
	int claimNotice(@Param("id") UUID id);
}
