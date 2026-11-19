package com.s2000coaching.repository;

import com.s2000coaching.domain.CoachPushSubscription;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

public interface CoachPushSubscriptionRepository extends JpaRepository<CoachPushSubscription, UUID> {

	Optional<CoachPushSubscription> findByEndpoint(String endpoint);

	@Transactional
	void deleteByEndpointAndCoachId(String endpoint, UUID coachId);
}
