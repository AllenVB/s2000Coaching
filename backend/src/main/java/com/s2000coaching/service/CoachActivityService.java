package com.s2000coaching.service;

import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.CoachActivityResponse;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What members have entered lately, newest first, for the coach's activity panel. Read-only: the
 * panel is a window onto the sessions themselves, so there is no separate feed to keep in step
 * and nothing to go stale if a session is corrected or deleted.
 *
 * <p>Whether an entry counts as "new" is the panel's own business, not this service's: the
 * browser remembers when the coach last looked and compares that against {@code recordedAt}.
 * Keeping it there means the count is per-device and needs no write on every glance.
 */
@Service
public class CoachActivityService {

	/** Enough to fill the panel and the management summary without turning into a report. */
	private static final int MAX_ENTRIES = 50;

	private final WorkoutLogRepository workoutLogRepository;

	public CoachActivityService(WorkoutLogRepository workoutLogRepository) {
		this.workoutLogRepository = workoutLogRepository;
	}

	@Transactional(readOnly = true)
	public List<CoachActivityResponse> recent(int limit) {
		int capped = Math.max(1, Math.min(limit, MAX_ENTRIES));
		List<UUID> ids = workoutLogRepository.findRecentIds(PageRequest.of(0, capped));
		if (ids.isEmpty()) {
			return List.of();
		}
		// The second query cannot keep the first one's order, so it is restored here.
		return workoutLogRepository.findAllWithSetsByIdIn(ids).stream()
				.sorted(Comparator.comparing(WorkoutLog::getUpdatedAt).reversed())
				.map(CoachActivityResponse::from)
				.toList();
	}
}
