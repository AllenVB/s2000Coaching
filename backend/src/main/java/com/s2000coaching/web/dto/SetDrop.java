package com.s2000coaching.web.dto;

/**
 * How a drop set goes on after its main set: {@code count} drops of {@code reps} each, the weight {@code percent} lower
 * every time. Checked by the service (1-5 drops, 5-60 %), so a wrong value answers 400 in Turkish.
 */
public record SetDrop(Integer count, String reps, Integer percent) {
}
