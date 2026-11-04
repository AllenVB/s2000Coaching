package com.s2000coaching.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.TrainingPlan;
import com.s2000coaching.domain.TrainingPlanDay;
import com.s2000coaching.domain.TrainingPlanExercise;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

/**
 * The four ready-made splits: changeset 071 seeds the named days, 072 fills three of them with the exercises
 * the coach chose. Full Body has no exercises because none were given for it.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class TrainingPlanTemplateSeedTest {

	private static final Set<String> SPLITS = Set.of("Full Body", "Push Pull Leg", "Torso Limbs", "Upper Lower");

	@Autowired
	private TrainingPlanRepository planRepository;

	@Test
	void shouldSeedTheFourSplitsAsTemplatesWithTheirDaysInOrder() {
		var templates = planRepository.findAllByMemberIsNullOrderByNameAsc();

		assertThat(templates).extracting(TrainingPlan::getName).containsAll(SPLITS);
		assertThat(daysOf(templates, "Full Body")).containsExactly("Full Body A", "Full Body B", "Full Body C");
		assertThat(daysOf(templates, "Push Pull Leg")).containsExactly("Push", "Pull", "Leg");
		assertThat(daysOf(templates, "Torso Limbs")).containsExactly("Torso A", "Limbs A", "Torso B", "Limbs B");
		assertThat(daysOf(templates, "Upper Lower")).containsExactly("Upper A", "Lower A", "Upper B", "Lower B");
	}

	@Test
	void shouldFillPushPullLegWithTheChosenExercisesInOrder() {
		var templates = planRepository.findAllByMemberIsNullOrderByNameAsc();

		assertThat(exercisesOf(templates, "Push Pull Leg", "Push")).containsExactly("Incline Press", "Chest Fly",
				"Lateral Raise", "Shoulder Press", "Reverse Fly", "Overhead Triceps Extension", "Pushdown");
		assertThat(exercisesOf(templates, "Push Pull Leg", "Pull")).containsExactly("Lat Pulldown",
				"Wide Grip Row Machine", "Cable Row", "Hyperextension", "Rope Pullover", "Biceps Curl", "Hammer Curl");
		assertThat(exercisesOf(templates, "Push Pull Leg", "Leg")).containsExactly("Leg Press",
				"Romanian Deadlift (RDL)", "Leg Extension", "Leg Curl", "Abductor", "Calf Raise");
	}

	@Test
	void shouldFillUpperLowerAndTorsoLimbsAndRepeatTheListOnTheSecondDay() {
		var templates = planRepository.findAllByMemberIsNullOrderByNameAsc();
		var upper = List.of("Incline Press", "Lat Pulldown", "Lateral Raise", "Wide Grip Row Machine", "Chest Fly",
				"Cable Row", "Biceps Curl", "Overhead Triceps Extension", "Pushdown");
		var lower = List.of("Romanian Deadlift (RDL)", "Leg Press", "Leg Extension", "Leg Curl", "Hyperextension",
				"Abductor", "Calf Raise", "Leg Raise", "Crunch");
		var torso = List.of("Incline Press", "Lat Pulldown", "Shoulder Press", "Chest Fly", "Wide Grip Row Machine",
				"Lateral Raise", "Cable Row", "Rope Pullover");
		var limbs = List.of("Leg Press", "Romanian Deadlift (RDL)", "Leg Extension", "Leg Curl", "Calf Raise",
				"Biceps Curl", "Hammer Curl", "Overhead Triceps Extension", "Pushdown");

		assertThat(exercisesOf(templates, "Upper Lower", "Upper A")).containsExactlyElementsOf(upper);
		assertThat(exercisesOf(templates, "Upper Lower", "Upper B")).containsExactlyElementsOf(upper);
		assertThat(exercisesOf(templates, "Upper Lower", "Lower A")).containsExactlyElementsOf(lower);
		assertThat(exercisesOf(templates, "Upper Lower", "Lower B")).containsExactlyElementsOf(lower);
		assertThat(exercisesOf(templates, "Torso Limbs", "Torso A")).containsExactlyElementsOf(torso);
		assertThat(exercisesOf(templates, "Torso Limbs", "Torso B")).containsExactlyElementsOf(torso);
		assertThat(exercisesOf(templates, "Torso Limbs", "Limbs A")).containsExactlyElementsOf(limbs);
		assertThat(exercisesOf(templates, "Torso Limbs", "Limbs B")).containsExactlyElementsOf(limbs);
	}

	/** Names, not sets or reps, were given: every exercise starts at 3 x 8-12 as a placeholder to be edited. */
	@Test
	void shouldStartEveryChosenExerciseAtThreeSetsOfEightToTwelve() {
		var chosen = splits().stream().filter(plan -> !plan.getName().equals("Full Body"))
				.flatMap(plan -> plan.getDays().stream()).flatMap(day -> day.getExercises().stream()).toList();

		assertThat(chosen).hasSize(90);
		assertThat(chosen).allSatisfy(x -> {
			assertThat(x.getSetCount()).isEqualTo(3);
			assertThat(x.getReps()).isEqualTo("8-12");
		});
	}

	/** Full Body stays a skeleton, and a template is never a member's live plan. */
	@Test
	void shouldLeaveFullBodyWithoutExercisesAndKeepEverySplitInactive() {
		var seeded = splits();

		assertThat(seeded).hasSize(4);
		assertThat(seeded).noneMatch(TrainingPlan::isActive);
		var fullBody = seeded.stream().filter(plan -> plan.getName().equals("Full Body")).findFirst().orElseThrow();
		assertThat(fullBody.getDays()).allSatisfy(day -> assertThat(day.getExercises()).isEmpty());
	}

	@Test
	void shouldReuseTheCatalogueEntriesThatAlreadyExistedInsteadOfDoublingThem() {
		var names = splits().stream().flatMap(plan -> plan.getDays().stream())
				.flatMap(day -> day.getExercises().stream()).map(x -> x.getExercise()).distinct().toList();

		// Lat Pulldown and Biceps Curl were in the catalogue already: one entry each, used by several days.
		assertThat(names.stream().filter(e -> e.getName().equals("Lat Pulldown"))).hasSize(1);
		assertThat(names.stream().filter(e -> e.getName().equals("Biceps Curl"))).hasSize(1);
	}

	private List<TrainingPlan> splits() {
		return planRepository.findAllByMemberIsNullOrderByNameAsc().stream()
				.filter(plan -> SPLITS.contains(plan.getName())).toList();
	}

	private static List<String> daysOf(List<TrainingPlan> templates, String name) {
		return planNamed(templates, name).getDays().stream().map(TrainingPlanDay::getName).toList();
	}

	private static List<String> exercisesOf(List<TrainingPlan> templates, String plan, String day) {
		return planNamed(templates, plan).getDays().stream().filter(d -> d.getName().equals(day)).findFirst()
				.orElseThrow().getExercises().stream()
				.sorted(Comparator.comparingInt(TrainingPlanExercise::getDisplayOrder))
				.map(x -> x.getExercise().getName()).toList();
	}

	private static TrainingPlan planNamed(List<TrainingPlan> templates, String name) {
		return templates.stream().filter(plan -> plan.getName().equals(name)).findFirst().orElseThrow();
	}
}
