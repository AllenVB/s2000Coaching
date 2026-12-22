package com.s2000coaching.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SaveTrainingSystemRequest(
		@NotBlank @Size(max = 80) String name,
		@NotBlank @Size(max = 1000) String principle,
		@NotEmpty @Size(max = 12) List<@NotBlank @Size(max = 200) String> steps) {
}
