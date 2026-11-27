package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.PhotoPose;
import com.s2000coaching.domain.ProgressPhoto;
import com.s2000coaching.domain.WeeklyNutrition;
import com.s2000coaching.repository.ProgressPhotoRepository;
import com.s2000coaching.repository.StoredFileRef;
import com.s2000coaching.repository.WeeklyNutritionRepository;
import com.s2000coaching.service.StoredPhotoCleanup.Outcome;
import com.s2000coaching.storage.PhotoStorage;
import com.s2000coaching.storage.PhotoStorageException;
import com.s2000coaching.storage.StoredFileNotFoundException;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.PlatformTransactionManager;

@ExtendWith(MockitoExtension.class)
class StoredPhotoCleanupTest {

	@Mock
	private ProgressPhotoRepository progressPhotos;
	@Mock
	private WeeklyNutritionRepository weeklyNutrition;
	@Mock
	private PhotoStorage storage;
	@Mock
	private PlatformTransactionManager transactionManager;

	private StoredPhotoCleanup cleanup;
	private Member member;

	@BeforeEach
	void setUp() {
		cleanup = new StoredPhotoCleanup(progressPhotos, weeklyNutrition, storage, transactionManager);
		member = new Member(UUID.randomUUID(), "uye@example.com", "Ahmet", "", 180, new BigDecimal("80"), "yok",
				MemberStatus.ACTIVE, Instant.now());
	}

	private ProgressPhoto progressPhoto(String key) {
		return new ProgressPhoto(UUID.randomUUID(), member, LocalDate.now(), PhotoPose.ON, key, "image/jpeg", 123, null,
				Instant.now());
	}

	private void progressPhotosStored(ProgressPhoto... photos) {
		List<StoredFileRef> refs = new ArrayList<>();
		for (ProgressPhoto photo : photos) {
			refs.add(new StoredFileRef(photo.getId(), photo.getStorageKey()));
			// Only reached when a photo gets as far as the row update.
			lenient().when(progressPhotos.findById(photo.getId())).thenReturn(Optional.of(photo));
		}
		when(progressPhotos.findFilesAfter(any(), any())).thenReturn(refs);
	}

	private void storageHolds(String key, byte[] bytes) {
		when(storage.read(key)).thenReturn(new ByteArrayInputStream(bytes));
	}

	@Test
	void shouldReEncodeAPhotoThatStillCarriesItsLocationAndPointTheRowAtTheCleanCopy() {
		ProgressPhoto photo = progressPhoto("old-key");
		progressPhotosStored(photo);
		storageHolds("old-key", TestPhotos.phoneJpeg(40, 20, 6));
		when(storage.store(any(), eq("image/jpeg"))).thenReturn("new-key");

		var report = cleanup.run();

		var stored = ArgumentCaptor.forClass(byte[].class);
		verify(storage).store(stored.capture(), eq("image/jpeg"));
		assertThat(TestPhotos.contains(stored.getValue(), TestPhotos.GPS_SECRET)).isFalse();
		assertThat(TestPhotos.decode(stored.getValue()).getHeight()).isEqualTo(40); // turned upright
		assertThat(photo.getStorageKey()).isEqualTo("new-key");
		assertThat(photo.getContentType()).isEqualTo("image/jpeg");
		assertThat(photo.getSizeBytes()).isEqualTo(stored.getValue().length);
		// The old file goes only after the row's transaction has committed.
		var order = inOrder(transactionManager, storage);
		order.verify(transactionManager).commit(any());
		order.verify(storage).delete("old-key");
		assertThat(report.progressPhotos().of(Outcome.CLEANED)).isEqualTo(1);
	}

	@Test
	void shouldLeaveAPhotoThatWasAlreadyCleanedOnUpload() {
		ProgressPhoto photo = progressPhoto("clean-key");
		progressPhotosStored(photo);
		storageHolds("clean-key", PhotoSanitizer.sanitizeAsJpeg(TestPhotos.phoneJpeg(40, 20, 1), 2000, 0.9f).content());

		var report = cleanup.run();

		verify(storage, never()).store(any(), any());
		verify(storage, never()).delete(any());
		assertThat(photo.getStorageKey()).isEqualTo("clean-key");
		assertThat(report.progressPhotos().of(Outcome.ALREADY_CLEAN)).isEqualTo(1);
	}

	/** An old WebP cannot be decoded, so it cannot be cleaned; deleting a member's photo is not this job's call. */
	@Test
	void shouldLeaveAPhotoThatCannotBeDecodedUntouched() {
		ProgressPhoto photo = progressPhoto("webp-key");
		progressPhotosStored(photo);
		storageHolds("webp-key", "RIFF....WEBPVP8 ".getBytes(StandardCharsets.US_ASCII));

		var report = cleanup.run();

		verify(storage, never()).store(any(), any());
		verify(storage, never()).delete(any());
		assertThat(photo.getStorageKey()).isEqualTo("webp-key");
		assertThat(report.progressPhotos().of(Outcome.UNREADABLE)).isEqualTo(1);
	}

	@Test
	void shouldCountAMissingFileAndCarryOn() {
		ProgressPhoto gone = progressPhoto("gone-key");
		ProgressPhoto next = progressPhoto("next-key");
		progressPhotosStored(gone, next);
		when(storage.read("gone-key")).thenThrow(new StoredFileNotFoundException("yok"));
		storageHolds("next-key", TestPhotos.phoneJpeg(10, 10, 1));
		when(storage.store(any(), any())).thenReturn("next-clean");

		var report = cleanup.run();

		assertThat(report.progressPhotos().of(Outcome.MISSING)).isEqualTo(1);
		assertThat(report.progressPhotos().of(Outcome.CLEANED)).isEqualTo(1);
		assertThat(next.getStorageKey()).isEqualTo("next-clean");
	}

	/** A photo deleted meanwhile must stay deleted: the clean copy goes, the row is not brought back. */
	@Test
	void shouldDropTheCleanCopyWhenThePhotoWasDeletedMeanwhile() {
		UUID id = UUID.randomUUID();
		when(progressPhotos.findFilesAfter(any(), any())).thenReturn(List.of(new StoredFileRef(id, "old-key")));
		when(progressPhotos.findById(id)).thenReturn(Optional.empty());
		storageHolds("old-key", TestPhotos.phoneJpeg(10, 10, 1));
		when(storage.store(any(), any())).thenReturn("new-key");

		var report = cleanup.run();

		verify(storage).delete("new-key");
		verify(storage, never()).delete("old-key");
		verify(progressPhotos, never()).save(any());
		assertThat(report.progressPhotos().of(Outcome.CHANGED_MEANWHILE)).isEqualTo(1);
	}

	@Test
	void shouldLeaveAWeekWhosePhotoWasReplacedMeanwhile() {
		var week = new WeeklyNutrition(UUID.randomUUID(), member, LocalDate.of(2026, 10, 26), 14_000, 50, 30, 20,
				Instant.now());
		week.attachPhoto("newer-upload", "image/jpeg", 10);
		when(progressPhotos.findFilesAfter(any(), any())).thenReturn(List.of());
		when(weeklyNutrition.findPhotoFilesAfter(any(), any()))
				.thenReturn(List.of(new StoredFileRef(week.getId(), "old-key")));
		when(weeklyNutrition.findById(week.getId())).thenReturn(Optional.of(week));
		storageHolds("old-key", TestPhotos.phoneJpeg(10, 10, 1));
		when(storage.store(any(), any())).thenReturn("clean-copy");

		var report = cleanup.run();

		assertThat(week.getPhotoKey()).isEqualTo("newer-upload");
		verify(storage).delete("clean-copy");
		verify(storage, never()).delete("old-key");
		assertThat(report.weeklyPhotos().of(Outcome.CHANGED_MEANWHILE)).isEqualTo(1);
	}

	@Test
	void shouldCleanAWeeklyFoodPhotoToTheAlbumSize() {
		var week = new WeeklyNutrition(UUID.randomUUID(), member, LocalDate.of(2026, 10, 26), 14_000, 50, 30, 20,
				Instant.now());
		week.attachPhoto("old-key", "image/png", 10);
		when(progressPhotos.findFilesAfter(any(), any())).thenReturn(List.of());
		when(weeklyNutrition.findPhotoFilesAfter(any(), any()))
				.thenReturn(List.of(new StoredFileRef(week.getId(), "old-key")));
		when(weeklyNutrition.findById(week.getId())).thenReturn(Optional.of(week));
		storageHolds("old-key", TestPhotos.png(WeeklyNutritionService.MAX_PHOTO_SIDE * 2, 100));
		when(storage.store(any(), eq("image/jpeg"))).thenReturn("clean-key");

		var report = cleanup.run();

		var stored = ArgumentCaptor.forClass(byte[].class);
		verify(storage).store(stored.capture(), any());
		assertThat(TestPhotos.decode(stored.getValue()).getWidth()).isEqualTo(WeeklyNutritionService.MAX_PHOTO_SIDE);
		assertThat(week.getPhotoKey()).isEqualTo("clean-key");
		assertThat(week.getPhotoContentType()).isEqualTo("image/jpeg");
		assertThat(week.getPhotoSizeBytes()).isEqualTo((long) stored.getValue().length);
		verify(storage).delete("old-key");
		assertThat(report.weeklyPhotos().of(Outcome.CLEANED)).isEqualTo(1);
	}

	@Test
	void shouldKeepTheOriginalWhenTheCleanCopyCannotBeWritten() {
		ProgressPhoto photo = progressPhoto("old-key");
		progressPhotosStored(photo);
		storageHolds("old-key", TestPhotos.phoneJpeg(10, 10, 1));
		when(storage.store(any(), any())).thenThrow(new PhotoStorageException("disk dolu"));

		var report = cleanup.run();

		assertThat(photo.getStorageKey()).isEqualTo("old-key");
		verify(storage, never()).delete(any());
		assertThat(report.progressPhotos().of(Outcome.FAILED)).isEqualTo(1);
	}

	/** Rows are read in batches by id, never all at once. */
	@Test
	void shouldWalkTheRowsBatchByBatch() {
		List<StoredFileRef> firstBatch = new ArrayList<>();
		for (int i = 0; i < StoredPhotoCleanup.BATCH_SIZE; i++) {
			firstBatch.add(new StoredFileRef(UUID.randomUUID(), "missing-" + i));
		}
		UUID lastOfFirst = firstBatch.get(firstBatch.size() - 1).id();
		when(progressPhotos.findFilesAfter(eq(new UUID(0L, 0L)), any(Pageable.class))).thenReturn(firstBatch);
		when(progressPhotos.findFilesAfter(eq(lastOfFirst), any(Pageable.class))).thenReturn(List.of());
		when(storage.read(any())).thenThrow(new StoredFileNotFoundException("yok"));

		var report = cleanup.run();

		verify(progressPhotos).findFilesAfter(eq(lastOfFirst), any(Pageable.class));
		assertThat(report.progressPhotos().total()).isEqualTo(StoredPhotoCleanup.BATCH_SIZE);
	}
}
