package com.s2000coaching.repository;

import java.time.LocalDate;
import java.util.UUID;

/** How many sets with at least one rep a member recorded for one catalogue exercise on one workout day. */
public record ExerciseDaySetCount(UUID exerciseId, LocalDate on, long sets) {
}
