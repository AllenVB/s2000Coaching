package com.s2000coaching.repository;

import com.s2000coaching.domain.MemberNotification;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MemberNotificationRepository extends JpaRepository<MemberNotification, UUID> {

	List<MemberNotification> findAllByMemberIdOrderByCreatedAtDesc(UUID memberId, Pageable pageable);

	List<MemberNotification> findAllByMemberIdAndReadAtIsNull(UUID memberId);

	long countByMemberIdAndReadAtIsNull(UUID memberId);

	void deleteAllByMemberId(UUID memberId);

	/** Removes one entry only if it is this member's; the count says whether there was one. */
	long deleteByIdAndMemberId(UUID id, UUID memberId);
}
