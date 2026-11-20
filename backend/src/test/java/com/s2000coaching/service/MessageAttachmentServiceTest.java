package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.MessageAttachmentRepository;
import com.s2000coaching.storage.PhotoStorage;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MessageAttachmentServiceTest {

	private final MessageService messages = mock(MessageService.class);
	private final MessageAttachmentRepository attachments = mock(MessageAttachmentRepository.class);
	private final PhotoStorage storage = mock(PhotoStorage.class);
	private final MessageAttachmentService service = new MessageAttachmentService(messages, attachments, storage, 8_388_608L);
	private final Member member = new Member(UUID.randomUUID(), "a@example.com", "Ayşe", "+905551112233", 168,
			new BigDecimal("62"), null, MemberStatus.ACTIVE, Instant.now());

	@Test
	void aStudentWhoSentThirtyFilesTodayIsStoppedBeforeAnythingIsStored() {
		when(attachments.countSentByMemberSince(eq(member.getId()), any())).thenReturn(30L);

		assertThatThrownBy(() -> service.sendAsMember(member, "AUDIO", "audio/webm", new byte[100], 5, null))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("24 saatte 30");
		verifyNoInteractions(storage);
		verify(messages, never()).sendAsMember(any(), anyString());
	}
}
