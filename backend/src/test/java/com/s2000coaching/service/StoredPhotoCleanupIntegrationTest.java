package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.domain.PhotoPose;
import com.s2000coaching.domain.ProgressPhoto;
import com.s2000coaching.domain.WeeklyNutrition;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.ProgressPhotoRepository;
import com.s2000coaching.repository.WeeklyNutritionRepository;
import com.s2000coaching.storage.PhotoStorage;
import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/**
 * Against the real schema: the batch queries (JPQL constructor expressions, uuid ordering) and the
 * row updates that a mocked repository cannot check.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class StoredPhotoCleanupIntegrationTest {

	@Autowired
	private StoredPhotoCleanup cleanup;
	@Autowired
	private ProgressPhotoRepository progressPhotos;
	@Autowired
	private WeeklyNutritionRepository weeklyNutrition;
	@Autowired
	private MemberRepository memberRepository;
	@MockitoBean
	private PhotoStorage storage;

	@Test
	void shouldPointEveryStoredPhotoAtACleanCopy() {
		Member member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Test Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(30_000, 49_999));
		member = memberRepository.save(member);
		String progressKey = "old/" + UUID.randomUUID() + ".jpg";
		String weeklyKey = "old/" + UUID.randomUUID() + ".jpg";
		ProgressPhoto photo = progressPhotos.save(new ProgressPhoto(UUID.randomUUID(), member, LocalDate.now(),
				PhotoPose.ON, progressKey, "image/jpeg", 999, null, Instant.now()));
		WeeklyNutrition week = new WeeklyNutrition(UUID.randomUUID(), member, LocalDate.of(2026, 10, 26), 14_000, 50,
				30, 20, Instant.now());
		week.attachPhoto(weeklyKey, "image/png", 999);
		week = weeklyNutrition.save(week);
		WeeklyNutrition withoutPhoto = weeklyNutrition.save(new WeeklyNutrition(UUID.randomUUID(), member,
				LocalDate.of(2026, 10, 19), 14_000, 50, 30, 20, Instant.now()));

		when(storage.read(any())).thenAnswer(call -> new ByteArrayInputStream(TestPhotos.phoneJpeg(40, 20, 6)));
		when(storage.store(any(), any())).thenAnswer(call -> "clean/" + UUID.randomUUID() + ".jpg");

		cleanup.run();

		ProgressPhoto cleanedPhoto = progressPhotos.findById(photo.getId()).orElseThrow();
		assertThat(cleanedPhoto.getStorageKey()).startsWith("clean/");
		assertThat(cleanedPhoto.getContentType()).isEqualTo("image/jpeg");
		assertThat(cleanedPhoto.getSizeBytes()).isNotEqualTo(999);
		WeeklyNutrition cleanedWeek = weeklyNutrition.findById(week.getId()).orElseThrow();
		assertThat(cleanedWeek.getPhotoKey()).startsWith("clean/");
		assertThat(cleanedWeek.getPhotoContentType()).isEqualTo("image/jpeg");
		assertThat(weeklyNutrition.findById(withoutPhoto.getId()).orElseThrow().hasPhoto()).isFalse();
	}
}
