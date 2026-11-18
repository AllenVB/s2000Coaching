package com.s2000coaching.repository;

import com.s2000coaching.domain.ScheduledMessage;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ScheduledMessageRepository extends JpaRepository<ScheduledMessage, UUID> {

	List<ScheduledMessage> findAllBySentAtIsNullOrderBySendAtAsc();

	List<ScheduledMessage> findAllByMemberIdAndSentAtIsNullOrderBySendAtAsc(UUID memberId);

	@Query("select s.id from ScheduledMessage s where s.sentAt is null and s.sendAt <= :now order by s.sendAt")
	List<UUID> findDueIds(@Param("now") Instant now);

	/** Marks one message sent, only if nobody did yet: 1 means this caller may send it. */
	@Modifying
	@Query("update ScheduledMessage s set s.sentAt = :now where s.id = :id and s.sentAt is null")
	int claim(@Param("id") UUID id, @Param("now") Instant now);

	@Modifying
	@Query("delete from ScheduledMessage s where s.id = :id and s.sentAt is null")
	int deletePending(@Param("id") UUID id);

	void deleteAllByMemberId(UUID memberId);
}
