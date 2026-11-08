package com.s2000coaching.analytics;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface AcquisitionRepository extends JpaRepository<Acquisition, UUID> {

	@Modifying
	@Query("delete from Acquisition a where a.subjectId = :subjectId")
	int deleteBySubject(UUID subjectId);
}
