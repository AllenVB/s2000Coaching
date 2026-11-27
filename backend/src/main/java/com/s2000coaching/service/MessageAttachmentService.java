package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MessageAttachment;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MessageAttachmentRepository;
import com.s2000coaching.storage.PhotoStorage;
import com.s2000coaching.web.dto.MessageResponse;
import java.io.InputStream;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Photos and voice messages in a coach-student thread. A photo is re-encoded on the way in (PhotoSanitizer), which
 * drops its location and camera data; a voice message is kept as recorded, at most a minute and a half. The bytes go
 * to the photo storage, only the key to the database. Each file can be read only by the student whose thread it is in
 * and by the coach. When a student is deleted, the files go too.
 */
@Service
public class MessageAttachmentService implements MemberDataEraser {

	/** What PhotoSanitizer can decode. No WebP: the JDK cannot read it, so its metadata could not be removed. */
	static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png");
	static final Set<String> AUDIO_TYPES = Set.of("audio/webm", "audio/mp4", "audio/aac", "audio/mpeg", "audio/ogg", "audio/x-m4a");
	static final long MAX_AUDIO_BYTES = 3L * 1024 * 1024;
	static final int MAX_AUDIO_SECONDS = 90;
	/**
	 * Photos and voice messages a student may send in 24 hours. Plenty for a day of meals and questions; it is there so
	 * one account cannot fill the disk. The coach's own are not counted.
	 */
	static final int MAX_MEMBER_FILES_PER_DAY = 30;

	private final MessageService messages;
	private final MessageAttachmentRepository attachments;
	private final PhotoStorage storage;
	private final long maxImageBytes;

	public MessageAttachmentService(MessageService messages, MessageAttachmentRepository attachments, PhotoStorage storage,
			@Value("${app.photos.max-size-bytes:8388608}") long maxImageBytes) {
		this.messages = messages;
		this.attachments = attachments;
		this.storage = storage;
		this.maxImageBytes = maxImageBytes;
	}

	public record StoredFile(InputStream content, String contentType, long sizeBytes) {
	}

	@Transactional
	public MessageResponse sendAsMember(Member member, String kind, String contentType, byte[] content, Integer seconds,
			String caption) {
		if (MessageAttachment.IMAGE.equals(kind) && !member.hasHealthDataConsent()) {
			throw new BadRequestException("Fotoğraf gönderebilmek için sağlık verisi işleme onayını vermen gerekiyor.");
		}
		if (attachments.countSentByMemberSince(member.getId(), Instant.now().minus(java.time.Duration.ofDays(1)))
				>= MAX_MEMBER_FILES_PER_DAY) {
			throw new BadRequestException(
					"Bugün için fotoğraf ve ses sınırına ulaştın (24 saatte %d). Yazıyla yazmaya devam edebilirsin."
							.formatted(MAX_MEMBER_FILES_PER_DAY));
		}
		Prepared file = prepare(kind, contentType, content, seconds);
		MessageResponse sent = messages.sendAsMember(member, bodyOf(kind, caption));
		return attach(sent, member.getId(), file);
	}

	@Transactional
	public MessageResponse sendAsCoach(UUID memberId, String kind, String contentType, byte[] content, Integer seconds,
			String caption) {
		Prepared file = prepare(kind, contentType, content, seconds);
		MessageResponse sent = messages.sendAsCoach(memberId, bodyOf(kind, caption));
		return attach(sent, memberId, file);
	}

	@Transactional(readOnly = true)
	public StoredFile readAsMember(Member member, UUID messageId) {
		MessageAttachment file = attachments.findByMessageId(messageId)
				.filter(attachment -> attachment.getMemberId().equals(member.getId()))
				.orElseThrow(() -> new NotFoundException("Dosya bulunamadı."));
		return open(file);
	}

	@Transactional(readOnly = true)
	public StoredFile readAsCoach(UUID messageId) {
		return open(attachments.findByMessageId(messageId).orElseThrow(() -> new NotFoundException("Dosya bulunamadı.")));
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		var files = attachments.findAllByMemberId(memberId);
		files.forEach(file -> storage.delete(file.getStorageKey()));
		attachments.deleteAll(files);
	}

	private record Prepared(String kind, String contentType, byte[] content, Integer seconds) {
	}

	private Prepared prepare(String kind, String contentType, byte[] content, Integer seconds) {
		String type = contentType == null ? "" : contentType.toLowerCase(Locale.ROOT).split(";")[0].trim();
		if (content == null || content.length == 0) {
			throw new BadRequestException("Dosya boş.");
		}
		if (MessageAttachment.IMAGE.equals(kind)) {
			if (!IMAGE_TYPES.contains(type)) {
				throw new BadRequestException("Yalnızca JPEG veya PNG fotoğraf gönderilebilir.");
			}
			if (content.length > maxImageBytes) {
				throw new BadRequestException("Fotoğraf en fazla %d MB olabilir.".formatted(maxImageBytes / (1024 * 1024)));
			}
			PhotoSanitizer.Sanitized clean = PhotoSanitizer.sanitize(content);
			return new Prepared(kind, clean.contentType(), clean.content(), null);
		}
		if (MessageAttachment.AUDIO.equals(kind)) {
			if (!AUDIO_TYPES.contains(type)) {
				throw new BadRequestException("Bu ses biçimi desteklenmiyor.");
			}
			if (content.length > MAX_AUDIO_BYTES || (seconds != null && seconds > MAX_AUDIO_SECONDS)) {
				throw new BadRequestException("Sesli mesaj en fazla %d saniye olabilir.".formatted(MAX_AUDIO_SECONDS));
			}
			return new Prepared(kind, type, content, seconds == null || seconds < 0 ? null : seconds);
		}
		throw new BadRequestException("Bilinmeyen dosya türü.");
	}

	private MessageResponse attach(MessageResponse sent, UUID memberId, Prepared file) {
		String key = storage.store(file.content(), file.contentType());
		MessageAttachment saved = attachments.save(new MessageAttachment(UUID.randomUUID(), sent.id(), memberId, file.kind(), key,
				file.contentType(), file.content().length, file.seconds(), Instant.now()));
		return sent.withAttachment(MessageService.attachmentOf(saved));
	}

	private StoredFile open(MessageAttachment file) {
		return new StoredFile(storage.read(file.getStorageKey()), file.getContentType(), file.getSizeBytes());
	}

	/** What the thread list and notifications show for it: the caption, or what it is. */
	private static String bodyOf(String kind, String caption) {
		if (caption != null && !caption.isBlank()) {
			return caption.trim().length() > 4000 ? caption.trim().substring(0, 4000) : caption.trim();
		}
		return MessageAttachment.AUDIO.equals(kind) ? "🎤 Sesli mesaj" : "📷 Fotoğraf";
	}
}
