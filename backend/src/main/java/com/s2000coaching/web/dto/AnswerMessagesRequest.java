package com.s2000coaching.web.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/**
 * The coach's answer to the messages on screen. {@code seenUntil} is when the newest of them was written: one that came
 * in meanwhile stays unread. Without a {@code reply} they are only marked read ("needs no answer").
 */
public record AnswerMessagesRequest(@Size(max = 4000) String reply, @NotNull Instant seenUntil) {
}
