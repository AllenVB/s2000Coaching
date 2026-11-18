package com.s2000coaching.service;

import com.s2000coaching.domain.WorkoutLog;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.WorkoutLogResponse;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The coach's quickest answer: a reaction and/or one line on a logged workout ("Squat'ta derinlik iyi"). The student
 * is told on their phone and sees it next to the workout. Sending both empty takes the answer back, silently.
 */
@Service
public class WorkoutReactionService {

	static final Set<String> REACTIONS = Set.of("👍", "🔥", "💪", "👏", "🎯");
	static final int MAX_COMMENT = 300;

	private final WorkoutLogRepository workoutLogs;
	private final MemberNotifier notifier;

	public WorkoutReactionService(WorkoutLogRepository workoutLogs, MemberNotifier notifier) {
		this.workoutLogs = workoutLogs;
		this.notifier = notifier;
	}

	@Transactional
	public WorkoutLogResponse react(UUID workoutLogId, String reaction, String comment) {
		WorkoutLog log = workoutLogs.findById(workoutLogId).orElseThrow(() -> new NotFoundException("Antrenman kaydı bulunamadı."));
		String emoji = reaction == null || reaction.isBlank() ? null : reaction.trim();
		if (emoji != null && !REACTIONS.contains(emoji)) {
			throw new BadRequestException("Bu tepki kullanılamıyor.");
		}
		String line = comment == null || comment.isBlank() ? null : comment.trim();
		if (line != null && line.length() > MAX_COMMENT) {
			throw new BadRequestException("Yorum en fazla " + MAX_COMMENT + " karakter olabilir.");
		}
		boolean news = (emoji != null && !emoji.equals(log.getCoachReaction())) || (line != null && !line.equals(log.getCoachComment()));
		log.react(emoji, line, Instant.now());
		if (news) {
			notifier.coachReactedToWorkout(log.getMember(), log.getDay().getName(), emoji, line != null);
		}
		return WorkoutLogResponse.from(log);
	}
}
