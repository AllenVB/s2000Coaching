package com.s2000coaching.web;

import com.s2000coaching.domain.MealSlot;
import com.s2000coaching.domain.Member;
import com.s2000coaching.service.MealPhotoService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.web.dto.MealPhotoResponse;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** The member's own meal photos; every route resolves the member from the bearer token. */
@RestController
public class MemberMealPhotoController {

	private final MealPhotoService service;
	private final MemberAuthService memberAuthService;

	public MemberMealPhotoController(MealPhotoService service, MemberAuthService memberAuthService) {
		this.service = service;
		this.memberAuthService = memberAuthService;
	}

	@GetMapping("/api/member/meal-photos")
	public List<MealPhotoResponse> list(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization) {
		Member member = memberAuthService.requireMember(authorization);
		return service.list(member.getId());
	}

	@PostMapping(value = "/api/member/meal-photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public MealPhotoResponse upload(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@RequestParam("file") MultipartFile file,
			@RequestParam("eatenOn") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate eatenOn,
			@RequestParam("slot") MealSlot slot,
			@RequestParam(value = "note", required = false) String note) throws IOException {
		Member member = memberAuthService.requireMember(authorization);
		return service.upload(member, eatenOn, slot, file.getBytes(), note);
	}

	/** {@code ?thumb=true} gives the small copy the lists use. */
	@GetMapping("/api/member/meal-photos/{id}/content")
	public ResponseEntity<InputStreamResource> content(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@PathVariable UUID id, @RequestParam(value = "thumb", defaultValue = "false") boolean thumb) {
		Member member = memberAuthService.requireMember(authorization);
		return image(service.readOwn(member, id, thumb));
	}

	@DeleteMapping("/api/member/meal-photos/{id}")
	public ResponseEntity<Void> delete(
			@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
			@PathVariable UUID id) {
		Member member = memberAuthService.requireMember(authorization);
		service.deleteOwn(member, id);
		return ResponseEntity.noContent().build();
	}

	/** Private, like every health-data image: the viewer's own browser may keep it (it never changes), no proxy may. */
	static ResponseEntity<InputStreamResource> image(MealPhotoService.StoredPhoto photo) {
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(photo.contentType()))
				.contentLength(photo.sizeBytes())
				.header(HttpHeaders.CACHE_CONTROL, "private, max-age=86400")
				.body(new InputStreamResource(photo.content()));
	}
}
