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
}
