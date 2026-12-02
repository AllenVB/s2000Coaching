package com.s2000coaching.repository;

import com.s2000coaching.domain.CoachDeviceToken;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachDeviceTokenRepository extends JpaRepository<CoachDeviceToken, UUID> {

	Optional<CoachDeviceToken> findByToken(String token);

	void deleteByTokenAndCoachId(String token, UUID coachId);
}
