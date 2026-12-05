package com.s2000coaching.domain;

import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * How an exercise's work splits between muscles, in percent (together 100), when the coach has not set it: read
 * from the exercise's name, failing that from its coarse group. The muscle with the largest share is the one the
 * exercise is for; the muscle map counts a set fully for it and for every other muscle in proportion to its share.
 */
public final class MuscleShares {

	public static final int TOTAL = 100;
	public static final int STEP = 5;

	private static final Locale TURKISH = Locale.forLanguageTag("tr-TR");

	private record Rule(Pattern pattern, Set<MuscleGroup> onlyFor, Map<Muscle, Integer> shares) {

		boolean matches(String text, MuscleGroup group) {
			return (onlyFor.isEmpty() || group == null || onlyFor.contains(group)) && pattern.matcher(text).find();
		}
	}

	/** Most specific first: "leg curl" before "curl", "romanian deadlift" before "deadlift", triceps work before presses. */
	private static final List<Rule> RULES = List.of(
			rule("(close ?grip|dar tutu[şs])[\\p{L} ]*(bench|press|push|[şs][ıi]nav)", Muscle.TRICEPS, 50,
					Muscle.GOGUS, 35, Muscle.ON_OMUZ, 15),
			rule("hip ?thrust|glute|bridge|k[öo]pr[üu]|kal[çc]a", Muscle.KALCA, 75, Muscle.ARKA_BACAK, 25),
			rule("abduct|abdukt|d[ıi][şs]a a[çc]", Muscle.KALCA, 100),
			rule("adduct|addukt|i[çc] bacak|i[çc]e kapa", Muscle.IC_BACAK, 100),
			rule("tricep|triseps|push ?down|skull|kick ?back|french|overhead[\\p{L} ]*extension", Muscle.TRICEPS, 100),
			rule("leg ?curl|hamstring|nordic|bacak b[üu]k", Muscle.ARKA_BACAK, 85, Muscle.BALDIR, 15),
			rule("leg ?ext|quad|bacak a[çc]", Muscle.ON_BACAK, 100),
			rule("romanian|\\brdl\\b|stiff|good ?morning", Muscle.ARKA_BACAK, 50, Muscle.KALCA, 30, Muscle.BEL, 20),
			rule("dead ?lift|[öo]l[üu] ?kald[ıi]r", Muscle.KALCA, 25, Muscle.ARKA_BACAK, 20, Muscle.BEL, 20,
					Muscle.ON_BACAK, 15, Muscle.TRAPEZ, 10, Muscle.ON_KOL, 10),
			rule("calf|calves|bald[ıi]r", Muscle.BALDIR, 100),
			rule("lunge|split|step ?up|bulgarian", Muscle.ON_BACAK, 45, Muscle.KALCA, 40, Muscle.IC_BACAK, 10,
					Muscle.ARKA_BACAK, 5),
			rule("squat|leg ?press|hack|[çc][öo]mel|sissy", Muscle.ON_BACAK, 50, Muscle.KALCA, 30, Muscle.IC_BACAK, 10,
					Muscle.ARKA_BACAK, 10),
			rule("rear ?delt|face ?pull|reverse ?(fly|flye|pec)|arka omuz", Muscle.ARKA_OMUZ, 70, Muscle.TRAPEZ, 30),
			rule("lateral|side ?raise|yan (omuz|a[çc][ıi][şs]|kald[ıi]r)", Muscle.YAN_OMUZ, 85, Muscle.TRAPEZ, 15),
			rule("front ?raise|[öo]n (omuz )?(a[çc][ıi][şs]|kald[ıi]r)", Muscle.ON_OMUZ, 90, Muscle.YAN_OMUZ, 10),
			rule("shrug|trapez", Muscle.TRAPEZ, 90, Muscle.ON_KOL, 10),
			rule("upright", Muscle.YAN_OMUZ, 50, Muscle.TRAPEZ, 40, Muscle.ON_OMUZ, 10),
			rule("overhead|shoulder ?press|military|\\bohp\\b|arnold|omuz ?press|push ?press", Muscle.ON_OMUZ, 50,
					Muscle.YAN_OMUZ, 25, Muscle.TRICEPS, 20, Muscle.TRAPEZ, 5),
			rule("chin ?up", Muscle.KANAT, 55, Muscle.BICEPS, 30, Muscle.ARKA_OMUZ, 10, Muscle.ON_KOL, 5),
			rule("pull ?up|barfiks|pull ?down|\\blat\\b|pull ?over", Muscle.KANAT, 60, Muscle.BICEPS, 20,
					Muscle.ARKA_OMUZ, 10, Muscle.TRAPEZ, 10),
			rule("\\brows?\\b|\\browing\\b|k[üu]rek|\\bt ?-?bar\\b", Muscle.KANAT, 45, Muscle.TRAPEZ, 25,
					Muscle.ARKA_OMUZ, 15, Muscle.BICEPS, 15),
			rule("hyper|back ?ext|\\bbel\\b", Muscle.BEL, 50, Muscle.KALCA, 30, Muscle.ARKA_BACAK, 20),
			rule("wrist|forearm|[öo]n ?kol|bilek", Muscle.ON_KOL, 100),
			rule("hammer", Muscle.BICEPS, 60, Muscle.ON_KOL, 40),
			rule("curl|bicep|biseps|preacher", Muscle.BICEPS, 85, Muscle.ON_KOL, 15),
			rule("farmer|carry|ta[şs][ıi]ma", Muscle.ON_KOL, 60, Muscle.TRAPEZ, 40),
			rule("oblique|russian|side ?plank|wood ?chop|pallof|yan kar[ıi]n", Muscle.YAN_KARIN, 70, Muscle.KARIN, 30),
			rule("crunch|plank|sit ?up|leg ?raise|kar[ıi]n|hollow|\\babs?\\b|mekik|bacak kald[ıi]r", Muscle.KARIN, 80,
					Muscle.YAN_KARIN, 20),
			rule("incline|e[ğg]imli|[üu]st g[öo][ğg][üu]s", Muscle.GOGUS, 55, Muscle.ON_OMUZ, 30, Muscle.TRICEPS, 15),
			rule("decline|alt g[öo][ğg][üu]s", Muscle.GOGUS, 70, Muscle.TRICEPS, 20, Muscle.ON_OMUZ, 10),
			rule("fly|flye|pec ?deck|cross ?over|kelebek", Muscle.GOGUS, 85, Muscle.ON_OMUZ, 15),
			rule("\\bdips?\\b|paralel", Muscle.GOGUS, 45, Muscle.TRICEPS, 40, Muscle.ON_OMUZ, 15),
			rule("bench|chest|g[öo][ğg][üu]s|push ?up|[şs][ıi]nav", Muscle.GOGUS, 60, Muscle.ON_OMUZ, 20,
					Muscle.TRICEPS, 20),
			// A bare "press" ("Dumbbell Press") is a chest press, unless the coach filed it under another group.
			new Rule(compile("press"), Set.of(MuscleGroup.GOGUS),
					shares(Muscle.GOGUS, 60, Muscle.ON_OMUZ, 20, Muscle.TRICEPS, 20)));

	private MuscleShares() {
	}

	/** What the name says the exercise works; empty when no rule knows the name. */
	public static Map<Muscle, Integer> forName(String name, MuscleGroup group) {
		if (name == null || name.isBlank()) {
			return Map.of();
		}
		// Both ways: Turkish turns "BARFİKS" into "barfiks" but "Incline" into "ıncline".
		String text = " " + name.toLowerCase(TURKISH) + " | " + name.toLowerCase(Locale.ROOT) + " ";
		return RULES.stream()
				.filter(rule -> rule.matches(text, group))
				.findFirst()
				.map(Rule::shares)
				.orElse(Map.of());
	}

	/** The coarse group's split; cardio, full-body and ungrouped exercises work no single muscle. */
	public static Map<Muscle, Integer> forGroup(MuscleGroup group) {
		if (group == null) {
			return Map.of();
		}
		return switch (group) {
			case GOGUS -> shares(Muscle.GOGUS, 60, Muscle.ON_OMUZ, 20, Muscle.TRICEPS, 20);
			case SIRT -> shares(Muscle.KANAT, 45, Muscle.TRAPEZ, 25, Muscle.ARKA_OMUZ, 15, Muscle.BICEPS, 15);
			case OMUZ -> shares(Muscle.ON_OMUZ, 35, Muscle.YAN_OMUZ, 35, Muscle.ARKA_OMUZ, 20, Muscle.TRAPEZ, 10);
			case KOL -> shares(Muscle.BICEPS, 45, Muscle.TRICEPS, 45, Muscle.ON_KOL, 10);
			case BACAK -> shares(Muscle.ON_BACAK, 40, Muscle.KALCA, 30, Muscle.ARKA_BACAK, 20, Muscle.IC_BACAK, 5,
					Muscle.BALDIR, 5);
			case KARIN -> shares(Muscle.KARIN, 80, Muscle.YAN_KARIN, 20);
			case KARDIYO, TUM_VUCUT -> Map.of();
		};
	}

	/** The split for an exercise the coach has not set, and where it came from. */
	public static Suggestion suggest(String name, MuscleGroup group) {
		Map<Muscle, Integer> byName = forName(name, group);
		if (!byName.isEmpty()) {
			return new Suggestion(byName, MuscleSource.NAME);
		}
		Map<Muscle, Integer> byGroup = forGroup(group);
		return new Suggestion(byGroup, byGroup.isEmpty() ? MuscleSource.NONE : MuscleSource.GROUP);
	}

	public record Suggestion(Map<Muscle, Integer> shares, MuscleSource source) {
	}

	/** The largest share in a split, the one a set counts fully for; 0 for an empty split. */
	public static int largest(Map<Muscle, Integer> shares) {
		return shares.values().stream().mapToInt(Integer::intValue).max().orElse(0);
	}

	static List<Map<Muscle, Integer>> allRuleShares() {
		return RULES.stream().map(Rule::shares).toList();
	}

	private static Rule rule(String pattern, Object... musclesAndShares) {
		return new Rule(compile(pattern), Set.of(), shares(musclesAndShares));
	}

	private static Pattern compile(String pattern) {
		return Pattern.compile(pattern, Pattern.UNICODE_CASE | Pattern.UNICODE_CHARACTER_CLASS);
	}

	private static Map<Muscle, Integer> shares(Object... musclesAndShares) {
		Map<Muscle, Integer> shares = new EnumMap<>(Muscle.class);
		for (int i = 0; i < musclesAndShares.length; i += 2) {
			shares.put((Muscle) musclesAndShares[i], (Integer) musclesAndShares[i + 1]);
		}
		return Collections.unmodifiableMap(shares);
	}
}
