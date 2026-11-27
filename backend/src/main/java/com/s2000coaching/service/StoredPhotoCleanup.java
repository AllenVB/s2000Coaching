package com.s2000coaching.service;

import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.ProgressPhotoRepository;
import com.s2000coaching.repository.StoredFileRef;
import com.s2000coaching.repository.WeeklyNutritionRepository;
import com.s2000coaching.storage.PhotoStorage;
import com.s2000coaching.storage.StoredFileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * One-off clean-up of member photos stored before uploads were cleaned: progress photos and weekly
 * food photos used to be kept exactly as sent, so a phone photo still carries its EXIF — where it was
 * taken, on which device. Each such photo is re-encoded the way an upload is today
 * ({@link PhotoSanitizer#sanitizeAsJpeg}, same size and quality) and its row pointed at the clean copy.
 *
 * <p>Safe to run more than once: a photo that is already a bare JPEG is left alone. A photo that cannot
 * be decoded (an old WebP, a damaged file) is also left alone and logged — deleting a member's photo is
 * not this job's decision. Rows are walked in id order, one batch of keys at a time and one photo's bytes
 * at a time, so the pass needs no more memory than a single upload.
 *
 * <p>Order per photo is the same as on upload: the clean copy is stored first, then the row changes in
 * its own transaction, and the old file is removed only after that commit. If the member deleted or
 * replaced the photo in the meantime, the row is not touched (and never re-created) and the clean copy
 * is removed instead.
 */
@Service
public class StoredPhotoCleanup {

	private static final Logger log = LoggerFactory.getLogger(StoredPhotoCleanup.class);

	static final int BATCH_SIZE = 50;
	/** Sorts before every other id in PostgreSQL's uuid order. */
	private static final UUID BEFORE_FIRST = new UUID(0L, 0L);

	/** What happened to one stored photo. */
	public enum Outcome {
		/** Re-encoded; the row now points at the clean copy. */
		CLEANED,
		/** Already a bare JPEG: nothing to remove. */
		ALREADY_CLEAN,
		/** Could not be decoded, e.g. WebP; left as it is. */
		UNREADABLE,
		/** The row's file is not in storage. */
		MISSING,
		/** Deleted or replaced while it was being cleaned; the row was left to the newer change. */
		CHANGED_MEANWHILE,
		/** Storage or database error; left as it is, a later run tries again. */
		FAILED
	}

	/** How many photos of one kind ended each way. */
	public record Counts(Map<Outcome, Integer> byOutcome) {

		public int of(Outcome outcome) {
			return byOutcome.getOrDefault(outcome, 0);
		}

		public int total() {
			return byOutcome.values().stream().mapToInt(Integer::intValue).sum();
		}

		@Override
		public String toString() {
			return "%d fotoğraf: %d temizlendi, %d zaten temizdi, %d okunamadı, %d dosyası yok, %d bu sırada değişti, %d hata"
					.formatted(total(), of(Outcome.CLEANED), of(Outcome.ALREADY_CLEAN), of(Outcome.UNREADABLE),
							of(Outcome.MISSING), of(Outcome.CHANGED_MEANWHILE), of(Outcome.FAILED));
		}
	}

	public record Report(Counts progressPhotos, Counts weeklyPhotos) {
	}

	/** Runs inside the row's own transaction; answers false when the row is gone or no longer points at {@code oldKey}. */
	@FunctionalInterface
	private interface Repoint {
		boolean apply(String oldKey, PhotoSanitizer.Sanitized clean, String newKey);
	}

	private final ProgressPhotoRepository progressPhotos;
	private final WeeklyNutritionRepository weeklyNutrition;
	private final PhotoStorage storage;
	private final TransactionTemplate transaction;

	public StoredPhotoCleanup(ProgressPhotoRepository progressPhotos, WeeklyNutritionRepository weeklyNutrition,
			PhotoStorage storage, PlatformTransactionManager transactionManager) {
		this.progressPhotos = progressPhotos;
		this.weeklyNutrition = weeklyNutrition;
		this.storage = storage;
		this.transaction = new TransactionTemplate(transactionManager);
	}

	public Report run() {
		Counts progress = cleanAll("İlerleme fotoğrafı", progressPhotos::findFilesAfter,
				ProgressPhotoService.MAX_SIDE, ProgressPhotoService.JPEG_QUALITY,
				id -> (oldKey, clean, newKey) -> progressPhotos.findById(id)
						.filter(photo -> photo.getStorageKey().equals(oldKey))
						.map(photo -> {
							photo.replaceFile(newKey, clean.contentType(), clean.content().length);
							return true;
						})
						.orElse(false));
		Counts weekly = cleanAll("Haftalık beslenme fotoğrafı", weeklyNutrition::findPhotoFilesAfter,
				WeeklyNutritionService.MAX_PHOTO_SIDE, WeeklyNutritionService.JPEG_QUALITY,
				id -> (oldKey, clean, newKey) -> weeklyNutrition.findById(id)
						.filter(week -> oldKey.equals(week.getPhotoKey()))
						.map(week -> {
							week.attachPhoto(newKey, clean.contentType(), clean.content().length);
							return true;
						})
						.orElse(false));
		return new Report(progress, weekly);
	}

	private Counts cleanAll(String label, BiFunction<UUID, Pageable, List<StoredFileRef>> nextBatch, int maxSide,
			float quality, Function<UUID, Repoint> repointRow) {
		Map<Outcome, Integer> counts = new EnumMap<>(Outcome.class);
		UUID after = BEFORE_FIRST;
		while (true) {
			List<StoredFileRef> batch = nextBatch.apply(after, PageRequest.of(0, BATCH_SIZE));
			for (StoredFileRef file : batch) {
				Outcome outcome = cleanOne(label, file, maxSide, quality, repointRow.apply(file.id()));
				counts.merge(outcome, 1, Integer::sum);
			}
			if (batch.size() < BATCH_SIZE) {
				break;
			}
			after = batch.get(batch.size() - 1).id();
		}
		Counts result = new Counts(counts);
		log.info("{} temizliği bitti — {}", label, result);
		return result;
	}

	private Outcome cleanOne(String label, StoredFileRef file, int maxSide, float quality, Repoint repoint) {
		String oldKey = file.storageKey();
		byte[] original;
		try (InputStream in = storage.read(oldKey)) {
			original = in.readAllBytes();
		} catch (StoredFileNotFoundException e) {
			log.warn("{} {}: dosyası depoda yok ({}), atlandı.", label, file.id(), oldKey);
			return Outcome.MISSING;
		} catch (IOException | RuntimeException e) {
			log.warn("{} {}: dosyası okunamadı ({}), atlandı.", label, file.id(), oldKey, e);
			return Outcome.FAILED;
		}

		if (PhotoSanitizer.isBareJpeg(original)) {
			return Outcome.ALREADY_CLEAN;
		}
		PhotoSanitizer.Sanitized clean;
		try {
			clean = PhotoSanitizer.sanitizeAsJpeg(original, maxSide, quality);
		} catch (BadRequestException e) {
			// Left exactly as it is: whether to keep or delete it is for the coach to decide.
			log.warn("{} {}: temizlenemedi, olduğu gibi bırakıldı ({}): {}", label, file.id(), oldKey, e.getMessage());
			return Outcome.UNREADABLE;
		}

		String newKey;
		try {
			newKey = storage.store(clean.content(), clean.contentType());
		} catch (RuntimeException e) {
			log.warn("{} {}: temiz kopya yazılamadı, olduğu gibi bırakıldı.", label, file.id(), e);
			return Outcome.FAILED;
		}

		boolean repointed;
		try {
			repointed = Boolean.TRUE.equals(transaction.execute(status -> repoint.apply(oldKey, clean, newKey)));
		} catch (RuntimeException e) {
			log.warn("{} {}: kayıt güncellenemedi, olduğu gibi bırakıldı.", label, file.id(), e);
			deleteQuietly(newKey);
			return Outcome.FAILED;
		}
		if (!repointed) {
			deleteQuietly(newKey);
			return Outcome.CHANGED_MEANWHILE;
		}
		// Committed: nothing points at the old file any more.
		deleteQuietly(oldKey);
		return Outcome.CLEANED;
	}

	/** A file that will not delete is only wasted bytes; it must not stop the pass. */
	private void deleteQuietly(String key) {
		try {
			storage.delete(key);
		} catch (RuntimeException e) {
			log.warn("Fotoğraf dosyası silinemedi: {}", key, e);
		}
	}
}
