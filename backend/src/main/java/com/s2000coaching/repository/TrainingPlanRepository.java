package com.s2000coaching.repository;

import com.s2000coaching.domain.TrainingPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingPlanRepository extends JpaRepository<TrainingPlan, UUID> {

	/** Templates are the plans with no owner. */
	List<TrainingPlan> findAllByMemberIsNullOrderByNameAsc();

	List<TrainingPlan> findAllByMemberIdOrderByCreatedAtDesc(UUID memberId);

	/** The coach's plans for the member ({@code false}) or the member's own ({@code true}). */
	List<TrainingPlan> findAllByMemberIdAndCreatedByMemberOrderByCreatedAtDesc(UUID memberId, boolean createdByMember);

	long countByMemberIdAndCreatedByMemberTrue(UUID memberId);

	Optional<TrainingPlan> findByMemberIdAndActiveTrue(UUID memberId);

	void deleteAllByMemberId(UUID memberId);

	/** Members who currently have a plan to follow. */
	@org.springframework.data.jpa.repository.Query("select p.member.id from TrainingPlan p where p.active = true and p.member is not null")
	List<UUID> findMemberIdsWithActivePlan();

	/** How many days the active plan the coach wrote has, per member: the workouts a week is planned for. */
	@org.springframework.data.jpa.repository.Query("""
			select p.member.id, count(d) from TrainingPlanDay d join d.plan p
			where p.active = true and p.member is not null and p.createdByMember = false
			group by p.member.id
			""")
	List<Object[]> activePlanDayCountPerMember();
}
