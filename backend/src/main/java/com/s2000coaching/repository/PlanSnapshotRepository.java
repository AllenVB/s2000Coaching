package com.s2000coaching.repository;

import com.s2000coaching.domain.PlanSnapshot;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlanSnapshotRepository extends JpaRepository<PlanSnapshot, UUID> {

	Optional<PlanSnapshot> findByPlanIdAndTakenOn(UUID planId, LocalDate takenOn);

	List<PlanSnapshot> findAllByPlanIdOrderByTakenOnDesc(UUID planId);

	void deleteAllByMemberId(UUID memberId);
}
