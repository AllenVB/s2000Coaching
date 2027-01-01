package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.Message;
import com.s2000coaching.domain.MessageSender;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.MessageRepository;
import com.s2000coaching.repository.projection.MemberUnreadCount;
import com.s2000coaching.web.dto.ConversationSummaryResponse;
import com.s2000coaching.web.dto.MessageResponse;
import com.s2000coaching.web.dto.UnreadSummaryResponse;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * One thread per member, two participants. Opening the thread marks the other side's messages
 * read, which is what clears the unread badges — so the badge and inbox queries deliberately
 * never load a thread.
 */
@Service
public class MessageService {

	/** Enough of the last message to recognise the thread in the inbox list. */
	private static final int PREVIEW_LENGTH = 140;

	private final MessageRepository messageRepository;
	private final MemberRepository memberRepository;
	private final MemberService memberService;
	private final MemberNotifier memberNotifier;
	private final CoachNotifier coachNotifier;
	private final com.s2000coaching.repository.MessageAttachmentRepository attachments;

	public MessageService(MessageRepository messageRepository, MemberRepository memberRepository,
			MemberService memberService, MemberNotifier memberNotifier,
			com.s2000coaching.repository.MessageAttachmentRepository attachments, CoachNotifier coachNotifier) {
		this.attachments = attachments;
		this.coachNotifier = coachNotifier;
		this.memberNotifier = memberNotifier;
		this.messageRepository = messageRepository;
		this.memberRepository = memberRepository;
		this.memberService = memberService;
	}

	/** Read as the member: the coach's messages become read. */
	@Transactional
	public List<MessageResponse> readThreadAsMember(UUID memberId) {
		markRead(memberId, MessageSender.COACH);
		return thread(memberId);
	}

	/** Read as the coach: the member's messages become read. */
	@Transactional
	public List<MessageResponse> readThreadAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		markRead(memberId, MessageSender.MEMBER);
		return thread(memberId);
	}

	/** The whole thread as it stands, marking nothing read: for the member's data export. */
	@Transactional(readOnly = true)
	public List<MessageResponse> threadForExport(UUID memberId) {
		return thread(memberId);
	}

	@Transactional
	public MessageResponse sendAsMember(Member member, String body) {
		// One notification per wait: the student's first unread message rings, the ones after it in a row do not.
		boolean alreadyWaiting = messageRepository.countByMemberIdAndSenderAndReadAtIsNull(member.getId(), MessageSender.MEMBER) > 0;
		MessageResponse sent = send(member, MessageSender.MEMBER, body);
		if (!alreadyWaiting) {
			coachNotifier.newMessage(member);
		}
		return sent;
	}

	@Transactional
	public MessageResponse sendAsCoach(UUID memberId, String body) {
		Member member = memberService.requireMember(memberId);
		// "Yanıt verdi" only when the student was waiting for an answer; otherwise the coach is starting the talk.
		boolean answering = messageRepository.countByMemberIdAndSenderAndReadAtIsNull(memberId, MessageSender.MEMBER) > 0
				|| lastSender(memberId) == MessageSender.MEMBER;
		MessageResponse sent = send(member, MessageSender.COACH, personalize(body, member.getFullName()));
		if (answering) {
			memberNotifier.coachReplied(member, "mesajına", "/uye/mesajlar");
		} else {
			memberNotifier.coachWrote(member, "/uye/mesajlar");
		}
		return sent;
	}

	/**
	 * One message to many students at once (a holiday schedule, a new feature). Each gets it in their own thread, with
	 * the usual notification, so their answers come back one to one.
	 */
	@Transactional
	public int broadcast(List<UUID> memberIds, String body) {
		int sent = 0;
		for (UUID memberId : new java.util.LinkedHashSet<>(memberIds)) {
			sendAsCoach(memberId, body);
			sent += 1;
		}
		return sent;
	}

	/**
	 * "{ad}" becomes the student's first name and "{adsoyad}" their full name, so one announcement or quick reply reads
	 * as written to each of them ("Merhaba {ad}" → "Merhaba Ayşe"). Case-insensitive; nothing else is touched.
	 */
	static String personalize(String body, String fullName) {
		String name = fullName == null ? "" : fullName.trim();
		String first = name.isEmpty() ? "" : name.split("\\s+")[0];
		return body.replaceAll("(?i)\\{adsoyad\\}", java.util.regex.Matcher.quoteReplacement(name))
				.replaceAll("(?i)\\{ad\\}", java.util.regex.Matcher.quoteReplacement(first));
	}

	public record ReplyStats(Integer averageMinutes, int replies, int waitingOver24h) {
	}

	/**
	 * How quickly the coach answers, over the last 30 days: from a student's first unanswered message to the coach's
	 * next one in that thread; and how many threads have waited more than a day.
	 */
	@Transactional(readOnly = true)
	public ReplyStats replyStats() {
		return replyStats(messageRepository.findAllByCreatedAtAfterOrderByCreatedAtAsc(Instant.now().minus(java.time.Duration.ofDays(30))),
				Instant.now());
	}

	static ReplyStats replyStats(List<Message> messages, Instant now) {
		Map<UUID, Instant> waitingSince = new HashMap<>();
		long totalMinutes = 0;
		int replies = 0;
		for (Message message : messages) {
			UUID memberId = message.getMember().getId();
			if (message.getSender() == MessageSender.MEMBER) {
				waitingSince.putIfAbsent(memberId, message.getCreatedAt());
			} else {
				Instant since = waitingSince.remove(memberId);
				if (since != null) {
					totalMinutes += java.time.Duration.between(since, message.getCreatedAt()).toMinutes();
					replies += 1;
				}
			}
		}
		int waiting = (int) waitingSince.values().stream().filter(since -> since.isBefore(now.minus(java.time.Duration.ofHours(24)))).count();
		return new ReplyStats(replies == 0 ? null : (int) (totalMinutes / replies), replies, waiting);
	}

	/** The unopened messages of each member, oldest first, with their files. */
	@Transactional(readOnly = true)
	public Map<Member, List<MessageResponse>> unreadByMember() {
		List<Message> unread = messageRepository.findAllUnread(MessageSender.MEMBER);
		Map<UUID, Member> members = new java.util.LinkedHashMap<>();
		Map<UUID, List<Message>> byMember = new HashMap<>();
		for (Message message : unread) {
			UUID id = message.getMember().getId();
			members.putIfAbsent(id, message.getMember());
			byMember.computeIfAbsent(id, key -> new java.util.ArrayList<>()).add(message);
		}
		Map<UUID, com.s2000coaching.domain.MessageAttachment> files = filesOf(unread);
		Map<Member, List<MessageResponse>> result = new java.util.LinkedHashMap<>();
		members.forEach((id, member) -> result.put(member,
				byMember.get(id).stream().map(message -> withFile(message, files)).toList()));
		return result;
	}

	/**
	 * Answers the messages the coach has in front of them, without opening the thread: the ones written until
	 * {@code seenUntil} become read, a later one still waits. A blank {@code reply} sends nothing.
	 */
	@Transactional
	public void answer(UUID memberId, String reply, Instant seenUntil) {
		memberService.requireMember(memberId);
		if (reply != null && !reply.isBlank()) {
			sendAsCoach(memberId, reply);
		}
		Instant now = Instant.now();
		messageRepository.findAllByMemberIdAndSenderAndReadAtIsNull(memberId, MessageSender.MEMBER).stream()
				.filter(message -> !message.getCreatedAt().isAfter(seenUntil))
				.forEach(message -> message.markRead(now));
	}

	private MessageSender lastSender(UUID memberId) {
		List<Message> thread = messageRepository.findAllByMemberIdOrderByCreatedAtAsc(memberId);
		return thread.isEmpty() ? null : thread.getLast().getSender();
	}

	/** How many of the coach's messages the member has not opened yet. */
	@Transactional(readOnly = true)
	public long countUnreadForMember(UUID memberId) {
		return messageRepository.countByMemberIdAndSenderAndReadAtIsNull(memberId, MessageSender.COACH);
	}

	/** The member's badge: polled, so it must not mark the coach's messages read. */
	@Transactional(readOnly = true)
	public UnreadSummaryResponse unreadForMember(UUID memberId) {
		List<Message> messages = messageRepository.findAllByMemberIdOrderByCreatedAtAsc(memberId);
		long unread = messages.stream()
				.filter(message -> message.getSender() == MessageSender.COACH && message.isUnread())
				.count();
		Instant lastMessageAt = messages.isEmpty() ? null : messages.getLast().getCreatedAt();
		return new UnreadSummaryResponse(unread, lastMessageAt);
	}

	/** The coach's badge: every member message still unopened, across all threads. */
	@Transactional(readOnly = true)
	public UnreadSummaryResponse unreadForCoach() {
		long unread = messageRepository.countBySenderAndReadAtIsNull(MessageSender.MEMBER);
		return new UnreadSummaryResponse(unread, null);
	}

	/**
	 * The coach's inbox: every member, so a thread can be started with someone who has never
	 * written. Members waiting on a reply come first, then the threads that moved most
	 * recently, then everyone else by name.
	 */
	@Transactional(readOnly = true)
	public List<ConversationSummaryResponse> conversations() {
		Map<UUID, Message> latest = new HashMap<>();
		for (Message message : messageRepository.findLatestPerMember()) {
			latest.putIfAbsent(message.getMember().getId(), message);
		}
		Map<UUID, Long> unread = messageRepository.countUnreadPerMember(MessageSender.MEMBER).stream()
				.collect(Collectors.toMap(MemberUnreadCount::memberId, MemberUnreadCount::count));

		return memberRepository.findAllByOrderByCreatedAtDesc().stream()
				.map(member -> summarise(member, latest.get(member.getId()),
						unread.getOrDefault(member.getId(), 0L)))
				.sorted(inboxOrder())
				.toList();
	}

	@Transactional(readOnly = true)
	public List<UUID> memberIdsAwaitingReply() {
		return messageRepository.findMemberIdsWithUnreadMemberMessages();
	}

	private ConversationSummaryResponse summarise(Member member, Message last, long unread) {
		return new ConversationSummaryResponse(
				member.getId(),
				member.getFullName(),
				member.getEmail(),
				member.getStatus(),
				unread,
				unread > 0,
				last == null ? null : last.getSender(),
				last == null ? null : preview(last.getBody()),
				last == null ? null : last.getCreatedAt());
	}

	private static Comparator<ConversationSummaryResponse> inboxOrder() {
		Comparator<ConversationSummaryResponse> waitingFirst =
				Comparator.comparing(ConversationSummaryResponse::awaitingReply).reversed();
		// A thread that has never moved sorts last rather than first, hence the null handling.
		Comparator<ConversationSummaryResponse> newestFirst = Comparator.comparing(
				ConversationSummaryResponse::lastMessageAt,
				Comparator.nullsLast(Comparator.reverseOrder()));
		return waitingFirst.thenComparing(newestFirst)
				.thenComparing(ConversationSummaryResponse::fullName, String.CASE_INSENSITIVE_ORDER);
	}

	private static String preview(String body) {
		String flattened = body.replaceAll("\\s+", " ").trim();
		return flattened.length() <= PREVIEW_LENGTH ? flattened
				: flattened.substring(0, PREVIEW_LENGTH).trim() + "…";
	}

	private MessageResponse send(Member member, MessageSender sender, String body) {
		Message message = messageRepository.save(
				new Message(UUID.randomUUID(), member, sender, body.trim(), Instant.now()));
		return MessageResponse.from(message);
	}

	private List<MessageResponse> thread(UUID memberId) {
		List<Message> messages = messageRepository.findAllByMemberIdOrderByCreatedAtAsc(memberId);
		Map<UUID, com.s2000coaching.domain.MessageAttachment> files = filesOf(messages);
		return messages.stream().map(message -> withFile(message, files)).toList();
	}

	private Map<UUID, com.s2000coaching.domain.MessageAttachment> filesOf(List<Message> messages) {
		return attachments.findAllByMessageIdIn(messages.stream().map(Message::getId).toList()).stream()
				.collect(Collectors.toMap(com.s2000coaching.domain.MessageAttachment::getMessageId, attachment -> attachment));
	}

	private static MessageResponse withFile(Message message,
			Map<UUID, com.s2000coaching.domain.MessageAttachment> files) {
		MessageResponse response = MessageResponse.from(message);
		var file = files.get(message.getId());
		return file == null ? response : response.withAttachment(attachmentOf(file));
	}

	static MessageResponse.Attachment attachmentOf(com.s2000coaching.domain.MessageAttachment file) {
		return new MessageResponse.Attachment(file.getKind(), file.getContentType(), file.getSizeBytes(), file.getDurationSeconds());
	}

	private void markRead(UUID memberId, MessageSender sender) {
		Instant now = Instant.now();
		messageRepository.findAllByMemberIdAndSenderAndReadAtIsNull(memberId, sender)
				.forEach(message -> message.markRead(now));
	}
}
