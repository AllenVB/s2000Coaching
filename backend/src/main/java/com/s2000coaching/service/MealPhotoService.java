package com.s2000coaching.service;

import com.s2000coaching.domain.MealPhoto;
import com.s2000coaching.domain.MealSlot;
import com.s2000coaching.domain.Member;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MealPhotoRepository;
import com.s2000coaching.storage.PhotoStorage;
import com.s2000coaching.web.dto.MealPhotoResponse;
import java.io.InputStream;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Meal photos: the member photographs what they ate, a day and a meal at a time, and the coach looks through them.
 *
 * <p>Every upload is decoded and written out again ({@link PhotoSanitizer}), which drops the phone's EXIF (where the
 * photo was taken, among other things) and proves the bytes are a picture. It is also shrunk on the way: a few photos
 * a day for months must not fill the server's disk, so the photo is kept at {@value #MAX_SIDE} px and a
 * {@value #THUMB_SIDE} px copy serves the lists. Photos older than the retention period are deleted every night.
 */
@Service
public class MealPhotoService implements MemberDataEraser {

	private static final Logger log = LoggerFactory.getLogger(MealPhotoService.class);

	static final int MAX_SIDE = 1600;
	static final int THUMB_SIDE = 480;
	/** How far back a meal can be added: enough to catch up on a missed week, not to backfill a year. */
	static final int MAX_DAYS_BACK = 30;
	static final int MAX_NOTE_LENGTH = 300;

	private final MealPhotoRepository repository;
	private final PhotoStorage photoStorage;
	private final MemberService memberService;
	private final Clock clock;
	private final long maxBytes;
	private final int maxPerDay;
	private final int retentionDays;

	public MealPhotoService(MealPhotoRepository repository, PhotoStorage photoStorage, MemberService memberService,
			Clock clock, @Value("${app.photos.max-size-bytes}") long maxBytes,
			@Value("${app.meal-photos.max-per-day}") int maxPerDay,
			@Value("${app.meal-photos.retention-days}") int retentionDays) {
		this.repository = repository;
		this.photoStorage = photoStorage;
		this.memberService = memberService;
		this.clock = clock;
		this.maxBytes = maxBytes;
		this.maxPerDay = maxPerDay;
		this.retentionDays = retentionDays;
	}

	@Transactional(readOnly = true)
	public List<MealPhotoResponse> list(UUID memberId) {
		return repository.findAllByMemberIdOrderByEatenOnDescCreatedAtDesc(memberId).stream()
				.map(MealPhotoResponse::from)
				.toList();
	}

	@Transactional(readOnly = true)
	public List<MealPhotoResponse> listAsCoach(UUID memberId) {
		memberService.requireMember(memberId);
		return list(memberId);
	}

	/** Files first, then the row: files without a row are invisible and harmless, a row without its file is broken. */
	@Transactional
	public MealPhotoResponse upload(Member member, LocalDate eatenOn, MealSlot slot, byte[] content, String note) {
		if (!member.hasHealthDataConsent()) {
			throw new BadRequestException(
					"Öğün fotoğrafı ekleyebilmek için sağlık verisi işleme onayını vermen gerekiyor.");
		}
		if (eatenOn == null || slot == null) {
			throw new BadRequestException("Günü ve öğünü seç.");
		}
		LocalDate today = LocalDate.now(clock);
		if (eatenOn.isAfter(today)) {
			throw new BadRequestException("Henüz gelmemiş bir güne öğün eklenemez.");
		}
		if (eatenOn.isBefore(today.minusDays(MAX_DAYS_BACK))) {
			throw new BadRequestException("En fazla %d gün öncesine öğün eklenebilir.".formatted(MAX_DAYS_BACK));
		}
		if (content == null || content.length == 0) {
			throw new BadRequestException("Fotoğraf dosyası boş.");
		}
		if (content.length > maxBytes) {
			throw new BadRequestException("Fotoğraf en fazla %d MB olabilir.".formatted(maxBytes / (1024 * 1024)));
		}
		String cleanNote = note == null || note.isBlank() ? null : note.strip();
		if (cleanNote != null && cleanNote.length() > MAX_NOTE_LENGTH) {
			throw new BadRequestException("Not en fazla %d karakter olabilir.".formatted(MAX_NOTE_LENGTH));
		}
		if (repository.countByMemberIdAndEatenOn(member.getId(), eatenOn) >= maxPerDay) {
			throw new BadRequestException(
					"Bir güne en fazla %d öğün fotoğrafı eklenebilir. Yenisi için önce birini sil.".formatted(maxPerDay));
		}

		PhotoSanitizer.Sanitized photo = PhotoSanitizer.sanitizeAsJpeg(content, MAX_SIDE, 0.82f);
		PhotoSanitizer.Sanitized thumb = PhotoSanitizer.sanitizeAsJpeg(photo.content(), THUMB_SIDE, 0.75f);
		String photoKey = photoStorage.store(photo.content(), photo.contentType());
		String thumbKey = photoStorage.store(thumb.content(), thumb.contentType());

		MealPhoto saved = repository.save(new MealPhoto(UUID.randomUUID(), member, eatenOn, slot, cleanNote, photoKey,
				photo.content().length, thumbKey, thumb.content().length, Instant.now(clock)));
		return MealPhotoResponse.from(saved);
	}

	/** The member's own photo; someone else's answers "not found", so ids cannot be probed. */
	@Transactional(readOnly = true)
	public StoredPhoto readOwn(Member member, UUID id, boolean thumbnail) {
		return read(own(member, id), thumbnail);
	}

	@Transactional(readOnly = true)
	public StoredPhoto readAsCoach(UUID id, boolean thumbnail) {
		return read(getOrThrow(id), thumbnail);
	}

	@Transactional
	public void deleteOwn(Member member, UUID id) {
		delete(own(member, id));
	}

	@Transactional
	public void deleteAsCoach(UUID id) {
		delete(getOrThrow(id));
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		for (MealPhoto photo : repository.findAllByMemberIdOrderByEatenOnDescCreatedAtDesc(memberId)) {
			deleteFiles(photo);
		}
		repository.deleteAllByMemberId(memberId);
	}

	/** Every night: photos older than the retention period go, files and rows. */
	@Scheduled(cron = "${app.meal-photos.cleanup-cron}")
	@Transactional
	public int purgeOld() {
		if (retentionDays <= 0) {
			return 0;
		}
		List<MealPhoto> old = repository.findAllByEatenOnBefore(LocalDate.now(clock).minusDays(retentionDays));
		for (MealPhoto photo : old) {
			repository.delete(photo);
			AfterCommit.run(() -> deleteFiles(photo));
		}
		if (!old.isEmpty()) {
			log.info("Öğün fotoğrafları: {} günden eski {} fotoğraf silindi", retentionDays, old.size());
		}
		return old.size();
	}

	private MealPhoto own(Member member, UUID id) {
		MealPhoto photo = getOrThrow(id);
		if (!photo.getMember().getId().equals(member.getId())) {
			throw new NotFoundException("Fotoğraf bulunamadı.");
		}
		return photo;
	}

	private StoredPhoto read(MealPhoto photo, boolean thumbnail) {
		String key = thumbnail ? photo.getThumbKey() : photo.getStorageKey();
		long size = thumbnail ? photo.getThumbSizeBytes() : photo.getSizeBytes();
		InputStream content = photoStorage.read(key);
		return new StoredPhoto(content, "image/jpeg", size);
	}

	private void delete(MealPhoto photo) {
		repository.delete(photo);
		AfterCommit.run(() -> deleteFiles(photo));
	}

	/** A file that will not delete is only wasted bytes; it must not keep the row. */
	private void deleteFiles(MealPhoto photo) {
		for (String key : List.of(photo.getStorageKey(), photo.getThumbKey())) {
			try {
				photoStorage.delete(key);
			} catch (RuntimeException e) {
				log.warn("Öğün fotoğrafı dosyası silinemedi: {}", key, e);
			}
		}
	}

	private MealPhoto getOrThrow(UUID id) {
		return repository.findById(id).orElseThrow(() -> new NotFoundException("Fotoğraf bulunamadı."));
	}

	/** The bytes plus what the browser needs to show them. */
	public record StoredPhoto(InputStream content, String contentType, long sizeBytes) {
	}
}
