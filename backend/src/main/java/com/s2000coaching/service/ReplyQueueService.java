package com.s2000coaching.service;

import com.s2000coaching.repository.CheckInRepository;
import com.s2000coaching.repository.FormCheckRepository;
import com.s2000coaching.web.dto.CheckInResponse;
import com.s2000coaching.web.dto.FormCheckResponse;
import com.s2000coaching.web.dto.ReplyQueueItem;
import com.s2000coaching.web.dto.ReplyQueueItem.Kind;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Everything waiting for the coach's answer in one list, longest waiting first: unopened messages, notes in the weekly
 * check-ins and form videos. Reading it marks nothing read.
 */
@Service
public class ReplyQueueService {

	private final MessageService messageService;
	private final CheckInRepository checkInRepository;
	private final FormCheckRepository formCheckRepository;

	public ReplyQueueService(MessageService messageService, CheckInRepository checkInRepository,
			FormCheckRepository formCheckRepository) {
		this.messageService = messageService;
		this.checkInRepository = checkInRepository;
		this.formCheckRepository = formCheckRepository;
	}

	@Transactional(readOnly = true)
	public List<ReplyQueueItem> load() {
		List<ReplyQueueItem> items = new ArrayList<>();
		messageService.unreadByMember().forEach((member, messages) -> items.add(new ReplyQueueItem(Kind.MESSAGE,
				member.getId(), member.getId(), member.getFullName(), messages.getFirst().createdAt(), messages, null, null)));
		checkInRepository.findAllWaitingForReply().forEach(checkIn -> items.add(new ReplyQueueItem(Kind.CHECK_IN,
				checkIn.getId(), checkIn.getMember().getId(), checkIn.getMember().getFullName(), checkIn.getUpdatedAt(),
				null, CheckInResponse.from(checkIn), null)));
		formCheckRepository.findAllWaitingForReply().forEach(check -> items.add(new ReplyQueueItem(Kind.FORM_CHECK,
				check.getId(), check.getMember().getId(), check.getMember().getFullName(), check.getCreatedAt(), null, null,
				FormCheckResponse.from(check))));
		items.sort(Comparator.comparing(ReplyQueueItem::waitingSince));
		return items;
	}
}
