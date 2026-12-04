package com.s2000coaching.repository;

import java.util.UUID;

/** How many sets with at least one rep a member recorded for one catalogue exercise over a stretch of days. */
public record ExerciseSetCount(UUID exerciseId, long sets) {
}
