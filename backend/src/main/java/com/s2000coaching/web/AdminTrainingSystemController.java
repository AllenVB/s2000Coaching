package com.s2000coaching.web;

import com.s2000coaching.service.TrainingSystemService;
import com.s2000coaching.web.dto.SaveTrainingSystemRequest;
import com.s2000coaching.web.dto.TrainingSystemResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Coach-only: the library of training systems (6'lı set, piramit, A-B-A ...). */
@RestController
public class AdminTrainingSystemController {

	private final TrainingSystemService systemService;

	public AdminTrainingSystemController(TrainingSystemService systemService) {
		this.systemService = systemService;
	}

	@GetMapping("/api/admin/training-systems")
	public List<TrainingSystemResponse> list() {
		return systemService.list();
	}

	@PostMapping("/api/admin/training-systems")
	@ResponseStatus(HttpStatus.CREATED)
	public TrainingSystemResponse create(@Valid @RequestBody SaveTrainingSystemRequest request) {
		return systemService.create(request);
	}

	@PutMapping("/api/admin/training-systems/{systemId}")
	public TrainingSystemResponse update(@PathVariable UUID systemId, @Valid @RequestBody SaveTrainingSystemRequest request) {
		return systemService.update(systemId, request);
	}

	@DeleteMapping("/api/admin/training-systems/{systemId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable UUID systemId) {
		systemService.delete(systemId);
	}
}
