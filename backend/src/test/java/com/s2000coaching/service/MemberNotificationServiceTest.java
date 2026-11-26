package com.s2000coaching.service;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import com.s2000coaching.repository.MemberNotificationRepository;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MemberNotificationServiceTest {

	private final MemberNotificationRepository repository = mock(MemberNotificationRepository.class);
	private final MemberNotificationService service = new MemberNotificationService(repository);

	@Test
	void aSwipedEntryIsDeletedOnlyAsTheMembersOwn() {
		UUID member = UUID.randomUUID();
		UUID entry = UUID.randomUUID();

		service.delete(member, entry);

		// Scoped by both ids: another member's entry id matches nothing.
		verify(repository).deleteByIdAndMemberId(entry, member);
		verifyNoMoreInteractions(repository);
	}

	@Test
	void clearingThePanelDeletesEveryEntryOfThatMember() {
		UUID member = UUID.randomUUID();

		service.deleteAll(member);

		verify(repository).deleteAllByMemberId(member);
		verifyNoMoreInteractions(repository);
	}
}
