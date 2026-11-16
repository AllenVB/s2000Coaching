package com.s2000coaching.repository;

import com.s2000coaching.domain.DeviceToken;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeviceTokenRepository extends JpaRepository<DeviceToken, UUID> {

	List<DeviceToken> findAllByMemberId(UUID memberId);

	Optional<DeviceToken> findByToken(String token);

	void deleteAllByMemberId(UUID memberId);

	void deleteByTokenAndMemberId(String token, UUID memberId);
}
