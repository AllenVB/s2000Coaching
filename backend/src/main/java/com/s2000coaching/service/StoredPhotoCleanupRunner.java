package com.s2000coaching.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Starts {@link StoredPhotoCleanup} once at startup, only when {@code app.photos.clean-stored-exif}
 * ({@code PHOTO_CLEAN_STORED_EXIF}) is true. Off by default: it is a one-off for photos stored before
 * uploads were cleaned, and it reads every stored photo.
 *
 * <p>It runs on its own thread so the site comes up at once instead of waiting for every photo; a
 * member using the site meanwhile is safe, because each photo is switched over in its own transaction
 * and only if its row has not changed.
 */
@Component
@ConditionalOnProperty(name = "app.photos.clean-stored-exif", havingValue = "true")
public class StoredPhotoCleanupRunner implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(StoredPhotoCleanupRunner.class);

	private final StoredPhotoCleanup cleanup;

	public StoredPhotoCleanupRunner(StoredPhotoCleanup cleanup) {
		this.cleanup = cleanup;
	}

	@Override
	public void run(ApplicationArguments args) {
		Thread worker = new Thread(this::cleanAll, "stored-photo-cleanup");
		worker.setDaemon(true);
		worker.start();
	}

	private void cleanAll() {
		log.info("Saklı fotoğraflardaki EXIF temizliği başladı.");
		try {
			StoredPhotoCleanup.Report report = cleanup.run();
			log.info("Saklı fotoğraflardaki EXIF temizliği bitti. İlerleme: {}. Haftalık beslenme: {}. "
					+ "PHOTO_CLEAN_STORED_EXIF ayarı artık kapatılabilir.", report.progressPhotos(), report.weeklyPhotos());
		} catch (RuntimeException e) {
			log.error("Saklı fotoğraflardaki EXIF temizliği yarıda kaldı; yeniden çalıştırmak güvenli.", e);
		}
	}
}
