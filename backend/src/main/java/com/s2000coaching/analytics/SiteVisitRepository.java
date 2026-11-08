package com.s2000coaching.analytics;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface SiteVisitRepository extends JpaRepository<SiteVisit, UUID> {

	@Modifying
	@Query("delete from SiteVisit v where v.occurredAt < :before")
	int deleteOlderThan(Instant before);
}
