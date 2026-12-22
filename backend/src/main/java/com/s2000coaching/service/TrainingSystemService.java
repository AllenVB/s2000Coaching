package com.s2000coaching.service;

import com.s2000coaching.domain.TrainingSystem;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.TrainingSystemRepository;
import com.s2000coaching.web.dto.SaveTrainingSystemRequest;
import com.s2000coaching.web.dto.TrainingSystemResponse;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The coach's library of training systems, picked when writing a plan exercise. */
@Service
public class TrainingSystemService {

	private final TrainingSystemRepository systemRepository;

	public TrainingSystemService(TrainingSystemRepository systemRepository) {
		this.systemRepository = systemRepository;
	}

	@Transactional(readOnly = true)
	public List<TrainingSystemResponse> list() {
		return systemRepository.findAllByOrderByNameAsc().stream().map(TrainingSystemResponse::from).toList();
	}

	@Transactional
	public TrainingSystemResponse create(SaveTrainingSystemRequest request) {
		String name = request.name().trim();
		if (systemRepository.existsByNameIgnoreCase(name)) {
			throw new ConflictException("Bu isimde bir sistem zaten var: " + name);
		}
		TrainingSystem system = new TrainingSystem(UUID.randomUUID(), name, request.principle().trim(),
				stepsText(request), Instant.now());
		return TrainingSystemResponse.from(systemRepository.save(system));
	}

	@Transactional
	public TrainingSystemResponse update(UUID systemId, SaveTrainingSystemRequest request) {
		TrainingSystem system = find(systemId);
		String name = request.name().trim();
		if (!system.getName().equalsIgnoreCase(name) && systemRepository.existsByNameIgnoreCase(name)) {
			throw new ConflictException("Bu isimde bir sistem zaten var: " + name);
		}
		system.update(name, request.principle().trim(), stepsText(request), Instant.now());
		return TrainingSystemResponse.from(system);
	}

	/** Exercises that used it simply lose the system; the foreign key sets them to null. */
	@Transactional
	public void delete(UUID systemId) {
		systemRepository.delete(find(systemId));
	}

	/** The system a plan exercise names, or null when none is chosen. */
	@Transactional(readOnly = true)
	public TrainingSystem findOrNull(UUID systemId) {
		return systemId == null ? null : find(systemId);
	}

	private TrainingSystem find(UUID systemId) {
		return systemRepository.findById(systemId).orElseThrow(() -> new NotFoundException("Sistem bulunamadı."));
	}

	private static String stepsText(SaveTrainingSystemRequest request) {
		return String.join("\n", request.steps().stream().map(String::trim).toList());
	}
}
