package com.s2000coaching.repository;

import com.s2000coaching.domain.ClientError;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClientErrorRepository extends JpaRepository<ClientError, UUID> {

	List<ClientError> findTop100ByOrderByLastSeenAtDesc();

	boolean existsByFingerprint(String fingerprint);

	/** A new error, or one more of a known one; a single statement, so two phones at once cannot collide. */
	@Modifying
	@Query(nativeQuery = true, value = """
			INSERT INTO client_error (id, fingerprint, message, stack, screen, platform, app_version, fatal, occurrences,
			                          first_seen_at, last_seen_at)
			VALUES (:id, :fingerprint, :message, :stack, :screen, :platform, :appVersion, :fatal, 1, :now, :now)
			ON CONFLICT (fingerprint) DO UPDATE
			SET occurrences = client_error.occurrences + 1, last_seen_at = excluded.last_seen_at,
			    fatal = client_error.fatal OR excluded.fatal
			""")
	void record(@Param("id") UUID id, @Param("fingerprint") String fingerprint, @Param("message") String message,
			@Param("stack") String stack, @Param("screen") String screen, @Param("platform") String platform,
			@Param("appVersion") String appVersion, @Param("fatal") boolean fatal, @Param("now") Instant now);

	int deleteByLastSeenAtBefore(Instant cutoff);
}
