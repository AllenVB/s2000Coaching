package com.s2000coaching.service;

import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.web.dto.SetCluster;
import com.s2000coaching.web.dto.SetDrop;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;

/**
 * Drop sets and clusters as a coach writes them and as they are stored: checked here, written to two short text
 * columns and read back. Kept apart from the service so the rules can be tested on their own.
 *
 * <ul>
 * <li>A drop set (set kind DROP) carries how it goes on after the main set: 1-5 drops, each of the given reps, the
 * weight 5-60 % lower each time. Stored per set as "count:reps:percent", joined with |.</li>
 * <li>A cluster joins consecutive sets (from &lt; to) with their own short rest (5-180 s) and an optional rep step
 * (-20 to +20) from one set to the next. Clusters may not overlap. Stored as "from-to:rest:step" joined with ;.</li>
 * </ul>
 */
final class SetSystems {

	static final int MAX_DROPS = 5;
	static final int MIN_DROP_PERCENT = 5;
	static final int MAX_DROP_PERCENT = 60;
	static final int MIN_CLUSTER_REST = 5;
	static final int MAX_CLUSTER_REST = 180;
	static final int MAX_REP_STEP = 20;

	private SetSystems() {
	}

	/**
	 * The stored form of the drops, or null when no set is a drop set. {@code kinds} are the sets' kinds, already
	 * checked; every DROP set must come with a complete drop, and a drop given for any other set is ignored.
	 */
	static String encodeDrops(List<String> kinds, List<SetDrop> drops) {
		if (kinds.stream().noneMatch("DROP"::equals)) {
			return null;
		}
		List<String> parts = new ArrayList<>(kinds.size());
		for (int index = 0; index < kinds.size(); index++) {
			if (!"DROP".equals(kinds.get(index))) {
				parts.add("");
				continue;
			}
			SetDrop drop = drops != null && index < drops.size() ? drops.get(index) : null;
			String set = (index + 1) + ".set";
			if (drop == null || drop.count() == null || drop.percent() == null || drop.reps() == null
					|| drop.reps().isBlank()) {
				throw new BadRequestException(set + " drop set: düşüş sayısını, düşüş tekrarını ve ağırlık yüzdesini gir.");
			}
			if (drop.count() < 1 || drop.count() > MAX_DROPS) {
				throw new BadRequestException(set + " drop set: düşüş sayısı 1 ile " + MAX_DROPS + " arasında olmalı.");
			}
			if (drop.percent() < MIN_DROP_PERCENT || drop.percent() > MAX_DROP_PERCENT) {
				throw new BadRequestException(set + " drop set: ağırlık düşüşü %" + MIN_DROP_PERCENT + " ile %"
						+ MAX_DROP_PERCENT + " arasında olmalı.");
			}
			String reps = drop.reps().trim();
			if (reps.length() > 16 || reps.contains("|") || reps.contains(":") || reps.contains(";")) {
				throw new BadRequestException(set + " drop set: düşüş tekrarı en fazla 16 karakter olmalı (| : ; olmadan).");
			}
			parts.add(drop.count() + ":" + reps + ":" + drop.percent());
		}
		return String.join("|", parts);
	}

	/** One entry per set: the drop of a DROP set, null for the others (and for sets the stored text does not reach). */
	static List<SetDrop> decodeDrops(String stored, int sets) {
		List<String> parts = stored == null || stored.isBlank() ? List.of() : Arrays.asList(stored.split("\\|", -1));
		List<SetDrop> result = new ArrayList<>(sets);
		for (int index = 0; index < sets; index++) {
			result.add(index < parts.size() ? parseDrop(parts.get(index)) : null);
		}
		return result;
	}

	private static SetDrop parseDrop(String part) {
		String[] pieces = part.split(":", -1);
		if (pieces.length != 3) {
			return null;
		}
		try {
			return new SetDrop(Integer.parseInt(pieces[0]), pieces[1], Integer.parseInt(pieces[2]));
		} catch (NumberFormatException e) {
			return null;
		}
	}

	/** The stored form of the clusters, or null with none; {@code sets} is how many sets the exercise has. */
	static String encodeClusters(List<SetCluster> clusters, int sets) {
		if (clusters == null || clusters.isEmpty()) {
			return null;
		}
		List<SetCluster> sorted = clusters.stream().sorted(Comparator.comparingInt(SetCluster::fromSet)).toList();
		int previousEnd = 0;
		List<String> parts = new ArrayList<>(sorted.size());
		for (SetCluster cluster : sorted) {
			String which = cluster.fromSet() + "–" + cluster.toSet() + ". setler";
			if (cluster.fromSet() < 1 || cluster.toSet() > sets || cluster.fromSet() >= cluster.toSet()) {
				throw new BadRequestException("Küme (" + which + "): en az iki ardışık, var olan seti seç.");
			}
			if (cluster.fromSet() <= previousEnd) {
				throw new BadRequestException("Kümeler iç içe geçemez: " + which + " başka bir kümeyle çakışıyor.");
			}
			if (cluster.restSeconds() == null || cluster.restSeconds() < MIN_CLUSTER_REST
					|| cluster.restSeconds() > MAX_CLUSTER_REST) {
				throw new BadRequestException("Küme (" + which + "): aradaki dinlenme " + MIN_CLUSTER_REST + " ile "
						+ MAX_CLUSTER_REST + " saniye arasında olmalı.");
			}
			if (cluster.repStep() != null && Math.abs(cluster.repStep()) > MAX_REP_STEP) {
				throw new BadRequestException("Küme (" + which + "): tekrar farkı -" + MAX_REP_STEP + " ile +"
						+ MAX_REP_STEP + " arasında olmalı.");
			}
			parts.add(cluster.fromSet() + "-" + cluster.toSet() + ":" + cluster.restSeconds() + ":"
					+ (cluster.repStep() == null ? "" : cluster.repStep()));
			previousEnd = cluster.toSet();
		}
		return String.join(";", parts);
	}

	/** The clusters that still fit the exercise's sets; a broken stored entry is skipped, not fatal. */
	static List<SetCluster> decodeClusters(String stored, int sets) {
		if (stored == null || stored.isBlank()) {
			return List.of();
		}
		List<SetCluster> result = new ArrayList<>();
		for (String part : stored.split(";")) {
			String[] pieces = part.split(":", -1);
			String[] range = pieces[0].split("-");
			if (pieces.length != 3 || range.length != 2) {
				continue;
			}
			try {
				int from = Integer.parseInt(range[0]);
				int to = Integer.parseInt(range[1]);
				if (from < 1 || to > sets || from >= to) {
					continue;
				}
				Integer step = pieces[2].isBlank() ? null : Integer.parseInt(pieces[2]);
				result.add(new SetCluster(from, to, Integer.parseInt(pieces[1]), step));
			} catch (NumberFormatException e) {
				// Skipped.
			}
		}
		return result;
	}

	static final int MAX_WEIGHT_PERCENT = 200;

	/** The stored form of the sets' weight percentages, or null when none is given. */
	static String encodeWeightPercents(List<Integer> percents, int sets) {
		if (percents == null || percents.stream().allMatch(java.util.Objects::isNull)) {
			return null;
		}
		List<String> parts = new ArrayList<>(sets);
		for (int index = 0; index < sets; index++) {
			Integer percent = index < percents.size() ? percents.get(index) : null;
			if (percent != null && (percent < 1 || percent > MAX_WEIGHT_PERCENT)) {
				throw new BadRequestException((index + 1) + ".set: ağırlık yüzdesi 1 ile " + MAX_WEIGHT_PERCENT
						+ " arasında olmalı.");
			}
			parts.add(percent == null ? "" : String.valueOf(percent));
		}
		return parts.stream().allMatch(String::isEmpty) ? null : String.join("|", parts);
	}

	/** One entry per set: its weight percentage, or null. */
	static List<Integer> decodeWeightPercents(String stored, int sets) {
		List<String> parts = stored == null || stored.isBlank() ? List.of() : Arrays.asList(stored.split("\\|", -1));
		List<Integer> result = new ArrayList<>(sets);
		for (int index = 0; index < sets; index++) {
			String part = index < parts.size() ? parts.get(index) : "";
			Integer value = null;
			if (!part.isBlank()) {
				try {
					value = Integer.parseInt(part.trim());
				} catch (NumberFormatException e) {
					value = null;
				}
			}
			result.add(value);
		}
		return result;
	}
}
