package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.MealPhoto;
import com.s2000coaching.domain.MealSlot;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.MealPhotoRepository;
import com.s2000coaching.storage.PhotoStorage;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MealPhotoServiceTest {

	private static final LocalDate TODAY = LocalDate.of(2026, 11, 27);

	@Mock
	private MealPhotoRepository repository;
	@Mock
	private PhotoStorage photoStorage;
	@Mock
	private MemberService memberService;

	private MealPhotoService service;
	private Member member;
	private final List<byte[]> stored = new ArrayList<>();

	@BeforeEach
	void setUp() {
		Clock clock = Clock.fixed(Instant.parse("2026-11-27T09:00:00Z"), ZoneId.of("Europe/Istanbul"));
		service = new MealPhotoService(repository, photoStorage, memberService, clock, 8L * 1024 * 1024, 8, 90);
		member = new Member(UUID.randomUUID(), "uye@example.com", "Ahmet", "", 184, new BigDecimal("80"), "5 yıl",
				MemberStatus.ACTIVE, Instant.now());
		member.grantHealthDataConsent(Instant.now());
	}

	private static byte[] jpeg(int width, int height) throws IOException {
		BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "jpeg", out);
		return out.toByteArray();
	}

	private void storageAccepts() {
		when(photoStorage.store(any(), eq("image/jpeg"))).thenAnswer(call -> {
			stored.add(call.getArgument(0));
			return "key-" + stored.size();
		});
		when(repository.save(any())).thenAnswer(call -> call.getArgument(0));
	}

	@Test
	void shouldStoreAShrunkPhotoAndASmallCopy() throws IOException {
		storageAccepts();

		var response = service.upload(member, TODAY, MealSlot.OGLE, jpeg(4000, 3000), "  tavuk ve pilav  ");

		assertThat(response.slot()).isEqualTo(MealSlot.OGLE);
		assertThat(response.eatenOn()).isEqualTo(TODAY);
		assertThat(response.note()).isEqualTo("tavuk ve pilav");
		assertThat(stored).hasSize(2);
		BufferedImage photo = ImageIO.read(new ByteArrayInputStream(stored.get(0)));
		BufferedImage thumb = ImageIO.read(new ByteArrayInputStream(stored.get(1)));
		assertThat(photo.getWidth()).isEqualTo(MealPhotoService.MAX_SIDE);
		assertThat(photo.getHeight()).isEqualTo(1200);
		assertThat(thumb.getWidth()).isEqualTo(MealPhotoService.THUMB_SIDE);
	}

	@Test
	void shouldKeepASmallPhotoAtItsOwnSize() throws IOException {
		storageAccepts();

		service.upload(member, TODAY.minusDays(3), MealSlot.KAHVALTI, jpeg(800, 600), null);

		assertThat(ImageIO.read(new ByteArrayInputStream(stored.get(0))).getWidth()).isEqualTo(800);
	}

	@Test
	void shouldRefuseWithoutHealthDataConsent() throws IOException {
		Member noConsent = new Member(UUID.randomUUID(), "b@example.com", "B", "", 170, new BigDecimal("70"), "",
				MemberStatus.ACTIVE, Instant.now());

		assertThatThrownBy(() -> service.upload(noConsent, TODAY, MealSlot.AKSAM, jpeg(10, 10), null))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("onay");
		verify(photoStorage, never()).store(any(), anyString());
	}

	@Test
	void shouldRefuseAFutureOrTooOldDay() throws IOException {
		byte[] photo = jpeg(10, 10);

		assertThatThrownBy(() -> service.upload(member, TODAY.plusDays(1), MealSlot.AKSAM, photo, null))
				.isInstanceOf(BadRequestException.class);
		assertThatThrownBy(() -> service.upload(member, TODAY.minusDays(31), MealSlot.AKSAM, photo, null))
				.isInstanceOf(BadRequestException.class);
		verify(photoStorage, never()).store(any(), anyString());
	}

	@Test
	void shouldRefuseWhenTheDayIsFull() throws IOException {
		when(repository.countByMemberIdAndEatenOn(member.getId(), TODAY)).thenReturn(8L);

		assertThatThrownBy(() -> service.upload(member, TODAY, MealSlot.GECE, jpeg(10, 10), null))
				.isInstanceOf(BadRequestException.class)
				.hasMessageContaining("en fazla 8");
	}

	@Test
	void shouldRefuseAFileThatIsNotAPicture() {
		assertThatThrownBy(() -> service.upload(member, TODAY, MealSlot.OGLE, new byte[] { 1, 2, 3, 4 }, null))
				.isInstanceOf(BadRequestException.class);
		verify(photoStorage, never()).store(any(), anyString());
	}

	@Test
	void shouldNotLetAMemberReadOrDeleteSomeoneElsesPhoto() {
		Member other = new Member(UUID.randomUUID(), "c@example.com", "C", "", 170, new BigDecimal("70"), "",
				MemberStatus.ACTIVE, Instant.now());
		MealPhoto photo = new MealPhoto(UUID.randomUUID(), other, TODAY, MealSlot.OGLE, null, "p", 10, "t", 5,
				Instant.now());
		when(repository.findById(photo.getId())).thenReturn(Optional.of(photo));

		assertThatThrownBy(() -> service.readOwn(member, photo.getId(), true)).isInstanceOf(NotFoundException.class);
		assertThatThrownBy(() -> service.deleteOwn(member, photo.getId())).isInstanceOf(NotFoundException.class);
		verify(repository, never()).delete(any());
	}

	@Test
	void shouldDeleteTheRowAndBothFiles() {
		MealPhoto photo = new MealPhoto(UUID.randomUUID(), member, TODAY, MealSlot.OGLE, null, "p", 10, "t", 5,
				Instant.now());
		when(repository.findById(photo.getId())).thenReturn(Optional.of(photo));

		service.deleteOwn(member, photo.getId());

		verify(repository).delete(photo);
		verify(photoStorage).delete("p");
		verify(photoStorage).delete("t");
	}

	@Test
	void shouldPurgePhotosOlderThanTheRetention() {
		MealPhoto old = new MealPhoto(UUID.randomUUID(), member, TODAY.minusDays(91), MealSlot.OGLE, null, "p", 10,
				"t", 5, Instant.now());
		when(repository.findAllByEatenOnBefore(TODAY.minusDays(90))).thenReturn(List.of(old));

		assertThat(service.purgeOld()).isEqualTo(1);
		verify(repository).delete(old);
		verify(photoStorage, times(2)).delete(anyString());
	}
}
