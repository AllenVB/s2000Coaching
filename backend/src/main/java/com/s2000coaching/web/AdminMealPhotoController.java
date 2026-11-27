package com.s2000coaching.web;

import com.s2000coaching.service.MealPhotoService;
import com.s2000coaching.web.dto.MealPhotoResponse;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The coach's view of a member's meal photos: look through them and remove one, never add (they are the member's). */
@RestController
public class AdminMealPhotoController {

	private final MealPhotoService service;

	public AdminMealPhotoController(MealPhotoService service) {
		this.service = service;
	}

	@GetMapping("/api/admin/members/{memberId}/meal-photos")
	public List<MealPhotoResponse> list(@PathVariable UUID memberId) {
		return service.listAsCoach(memberId);
	}

	@GetMapping("/api/admin/meal-photos/{id}/content")
	public ResponseEntity<InputStreamResource> content(@PathVariable UUID id,
			@RequestParam(value = "thumb", defaultValue = "false") boolean thumb) {
		return MemberMealPhotoController.image(service.readAsCoach(id, thumb));
	}

	@DeleteMapping("/api/admin/meal-photos/{id}")
	public ResponseEntity<Void> delete(@PathVariable UUID id) {
		service.deleteAsCoach(id);
		return ResponseEntity.noContent().build();
	}
}
