package com.s2000coaching.web.dto;

/**
 * Sets {@code fromSet} to {@code toSet} (1-based, inclusive) done as one cluster: {@code restSeconds} apart instead of
 * the exercise's rest, each set {@code repStep} reps more (or fewer, when negative) than the one before. {@code repStep}
 * may be null when the coach wrote each set's reps by hand.
 */
public record SetCluster(int fromSet, int toSet, Integer restSeconds, Integer repStep) {
}
