package com.s2000coaching.repository;

import com.s2000coaching.domain.CardioPlan;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CardioPlanRepository extends JpaRepository<CardioPlan, UUID> {

	List<CardioPlan> findAllByMemberIsNullOrderByNameAsc();

	List<CardioPlan> findAllByMemberIdOrderByCreatedAtDesc(UUID memberId);

	Optional<CardioPlan> findByMemberIdAndActiveTrue(UUID memberId);

	@Modifying
	@Query("update CardioPlan p set p.active = false where p.member.id = :memberId and p.id <> :keep")
	int deactivateOthers(@Param("memberId") UUID memberId, @Param("keep") UUID keep);

	List<CardioPlan> findAllByMemberId(UUID memberId);
}
