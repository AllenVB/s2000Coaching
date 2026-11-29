package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.web.dto.SetCluster;
import com.s2000coaching.web.dto.SetDrop;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

class SetSystemsTest {

	@Test
	void shouldStoreADropForEachDropSetAndReadItBack() {
		var kinds = List.of("NORMAL", "NORMAL", "DROP");
		var drops = Arrays.asList(null, new SetDrop(1, "x", 10), new SetDrop(2, " 8-10 ", 20));

		String stored = SetSystems.encodeDrops(kinds, drops);

		// A drop given for a set that is not a drop set (the second) is not kept.
		assertThat(stored).isEqualTo("||2:8-10:20");
		assertThat(SetSystems.decodeDrops(stored, 3)).containsExactly(null, null, new SetDrop(2, "8-10", 20));
	}

	@Test
	void shouldStoreNothingWithoutADropSet() {
		assertThat(SetSystems.encodeDrops(List.of("NORMAL", "TUKENIS"), null)).isNull();
		assertThat(SetSystems.decodeDrops(null, 2)).containsExactly(null, null);
	}

	@Test
	void shouldAskForEveryPartOfADrop() {
		assertThatThrownBy(() -> SetSystems.encodeDrops(List.of("DROP"), null))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("1.set drop set");
		assertThatThrownBy(() -> SetSystems.encodeDrops(List.of("DROP"), List.of(new SetDrop(6, "8", 20))))
				.hasMessageContaining("düşüş sayısı");
		assertThatThrownBy(() -> SetSystems.encodeDrops(List.of("DROP"), List.of(new SetDrop(2, "8", 70))))
				.hasMessageContaining("ağırlık düşüşü");
		assertThatThrownBy(() -> SetSystems.encodeDrops(List.of("DROP"), List.of(new SetDrop(2, "8:9", 20))))
				.hasMessageContaining("düşüş tekrarı");
	}

	@Test
	void shouldStoreClustersInOrderAndReadThemBack() {
		String stored = SetSystems.encodeClusters(
				List.of(new SetCluster(4, 5, 20, null), new SetCluster(1, 2, 15, -2)), 5);

		assertThat(stored).isEqualTo("1-2:15:-2;4-5:20:");
		assertThat(SetSystems.decodeClusters(stored, 5))
				.containsExactly(new SetCluster(1, 2, 15, -2), new SetCluster(4, 5, 20, null));
		// Sets removed later: a cluster that no longer fits is left out rather than shown wrong.
		assertThat(SetSystems.decodeClusters(stored, 3)).containsExactly(new SetCluster(1, 2, 15, -2));
	}

	@Test
	void shouldRefuseAClusterThatDoesNotMakeSense() {
		assertThatThrownBy(() -> SetSystems.encodeClusters(List.of(new SetCluster(2, 2, 15, null)), 3))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("en az iki");
		assertThatThrownBy(() -> SetSystems.encodeClusters(List.of(new SetCluster(1, 4, 15, null)), 3))
				.hasMessageContaining("en az iki");
		assertThatThrownBy(() -> SetSystems.encodeClusters(
				List.of(new SetCluster(1, 3, 15, null), new SetCluster(3, 4, 15, null)), 4))
				.hasMessageContaining("iç içe");
		assertThatThrownBy(() -> SetSystems.encodeClusters(List.of(new SetCluster(1, 2, 2, null)), 3))
				.hasMessageContaining("dinlenme");
		assertThatThrownBy(() -> SetSystems.encodeClusters(List.of(new SetCluster(1, 2, 15, 30)), 3))
				.hasMessageContaining("tekrar farkı");
		assertThat(SetSystems.encodeClusters(List.of(), 3)).isNull();
	}

	@Test
	void shouldStoreEachSetsWeightPercentAndReadItBack() {
		String stored = SetSystems.encodeWeightPercents(Arrays.asList(70, 100, null, 85, 90), 4);

		// A percentage for a set that is not there (the fifth) goes with it.
		assertThat(stored).isEqualTo("70|100||85");
		assertThat(SetSystems.decodeWeightPercents(stored, 4)).containsExactly(70, 100, null, 85);
		assertThat(SetSystems.decodeWeightPercents(null, 2)).containsExactly(null, null);
		assertThat(SetSystems.encodeWeightPercents(Arrays.asList(null, null), 2)).isNull();
	}

	@Test
	void shouldRefuseAWeightPercentOutOfRange() {
		assertThatThrownBy(() -> SetSystems.encodeWeightPercents(List.of(0), 1))
				.isInstanceOf(BadRequestException.class).hasMessageContaining("ağırlık yüzdesi");
		assertThatThrownBy(() -> SetSystems.encodeWeightPercents(List.of(100, 250), 2))
				.hasMessageContaining("2.set");
	}
}
