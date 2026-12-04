package com.s2000coaching.domain;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;

/**
 * The muscles an exercise works when the coach has not named them: read from its coarse group, so the muscle map
 * has something to show for a catalogue filled in before muscles existed. Cardio, full-body and ungrouped
 * exercises count for no muscle.
 */
public final class MuscleDefaults {

	private MuscleDefaults() {
	}

	public static Map<Muscle, MuscleRole> forGroup(MuscleGroup group) {
		if (group == null) {
			return Map.of();
		}
		Map<Muscle, MuscleRole> muscles = new EnumMap<>(Muscle.class);
		switch (group) {
			case GOGUS -> {
				muscles.put(Muscle.GOGUS, MuscleRole.PRIMARY);
				muscles.put(Muscle.ON_OMUZ, MuscleRole.SECONDARY);
				muscles.put(Muscle.TRICEPS, MuscleRole.SECONDARY);
			}
			case SIRT -> {
				muscles.put(Muscle.KANAT, MuscleRole.PRIMARY);
				muscles.put(Muscle.TRAPEZ, MuscleRole.PRIMARY);
				muscles.put(Muscle.ARKA_OMUZ, MuscleRole.SECONDARY);
				muscles.put(Muscle.BICEPS, MuscleRole.SECONDARY);
				muscles.put(Muscle.BEL, MuscleRole.SECONDARY);
			}
			case OMUZ -> {
				muscles.put(Muscle.ON_OMUZ, MuscleRole.PRIMARY);
				muscles.put(Muscle.YAN_OMUZ, MuscleRole.PRIMARY);
				muscles.put(Muscle.ARKA_OMUZ, MuscleRole.PRIMARY);
				muscles.put(Muscle.TRAPEZ, MuscleRole.SECONDARY);
				muscles.put(Muscle.TRICEPS, MuscleRole.SECONDARY);
			}
			case KOL -> {
				muscles.put(Muscle.BICEPS, MuscleRole.PRIMARY);
				muscles.put(Muscle.TRICEPS, MuscleRole.PRIMARY);
				muscles.put(Muscle.ON_KOL, MuscleRole.SECONDARY);
			}
			case BACAK -> {
				muscles.put(Muscle.ON_BACAK, MuscleRole.PRIMARY);
				muscles.put(Muscle.ARKA_BACAK, MuscleRole.PRIMARY);
				muscles.put(Muscle.KALCA, MuscleRole.PRIMARY);
				muscles.put(Muscle.IC_BACAK, MuscleRole.SECONDARY);
				muscles.put(Muscle.BALDIR, MuscleRole.SECONDARY);
			}
			case KARIN -> {
				muscles.put(Muscle.KARIN, MuscleRole.PRIMARY);
				muscles.put(Muscle.YAN_KARIN, MuscleRole.SECONDARY);
			}
			case KARDIYO, TUM_VUCUT -> {
				return Map.of();
			}
		}
		return Collections.unmodifiableMap(muscles);
	}
}
