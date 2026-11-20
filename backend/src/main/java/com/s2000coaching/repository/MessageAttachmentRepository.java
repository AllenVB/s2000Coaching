package com.s2000coaching.repository;

import com.s2000coaching.domain.MessageAttachment;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessageAttachmentRepository extends JpaRepository<MessageAttachment, UUID> {

	List<MessageAttachment> findAllByMessageIdIn(Collection<UUID> messageIds);

	Optional<MessageAttachment> findByMessageId(UUID messageId);

	List<MessageAttachment> findAllByMemberId(UUID memberId);

	/** Files this student (not the coach) sent since {@code since}, for the daily cap. */
	@org.springframework.data.jpa.repository.Query("""
			select count(a) from MessageAttachment a, Message m
			where m.id = a.messageId and a.memberId = :memberId
			  and m.sender = com.s2000coaching.domain.MessageSender.MEMBER and a.createdAt > :since
			""")
	long countSentByMemberSince(@org.springframework.data.repository.query.Param("memberId") UUID memberId,
			@org.springframework.data.repository.query.Param("since") java.time.Instant since);
}
