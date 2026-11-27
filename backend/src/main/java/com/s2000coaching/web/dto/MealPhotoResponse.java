package com.s2000coaching.web.dto;

import com.s2000coaching.domain.MealPhoto;
import com.s2000coaching.domain.MealSlot;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** A meal photo's details; the image itself is fetched from its own address. */
public record MealPhotoResponse(UUID id, LocalDate eatenOn, MealSlot slot, String note, Instant createdAt) {

	public static MealPhotoResponse from(MealPhoto photo) {
		return new MealPhotoResponse(photo.getId(), photo.getEatenOn(), photo.getSlot(), photo.getNote(),
				photo.getCreatedAt());
	}
}
