package com.s2000coaching.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

/** The four ready-made splits that changeset 071 seeds: named days, no exercises, never active. */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class TrainingPlanTemplateSeedTest {

	@Autowired
	private TrainingPlanRepository planRepository;

	@Test
	void shouldSeedTheFourSplitsAsTemplatesWithTheirDaysInOrder() {
		var templates = planRepository.findAllByMemberIsNullOrderByNameAsc();

		assertThat(templates).extracting(TrainingPlan::getName)
				.contains("Full Body", "Push Pull Leg", "Torso Limbs", "Upper Lower");
		assertThat(daysOf(templates, "Full Body")).containsExactly("Full Body A", "Full Body B", "Full Body C");
		assertThat(daysOf(templates, "Push Pull Leg")).containsExactly("Push", "Pull", "Leg");
		assertThat(daysOf(templates, "Torso Limbs")).containsExactly("Torso A", "Limbs A", "Torso B", "Limbs B");
		assertThat(daysOf(templates, "Upper Lower")).containsExactly("Upper A", "Lower A", "Upper B", "Lower B");
	}

	/** Skeletons: the exercises are the coach's to add, and a template is never a member's live plan. */
	@Test
	void shouldLeaveTheSplitsWithoutExercisesAndInactive() {
		var seeded = planRepository.findAllByMemberIsNullOrderByNameAsc().stream()
				.filter(plan -> java.util.Set.of("Full Body", "Push Pull Leg", "Torso Limbs", "Upper Lower")
						.contains(plan.getName()))
				.toList();

		assertThat(seeded).hasSize(4);
		assertThat(seeded).noneMatch(TrainingPlan::isActive);
		assertThat(seeded).allSatisfy(plan -> assertThat(plan.getDays())
				.allSatisfy(day -> assertThat(day.getExercises()).isEmpty()));
	}

	private static java.util.List<String> daysOf(java.util.List<TrainingPlan> templates, String name) {
		return templates.stream().filter(plan -> plan.getName().equals(name)).findFirst().orElseThrow()
				.getDays().stream().map(TrainingPlanDay::getName).toList();
	}
}
