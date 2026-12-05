package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.Exercise;
import com.s2000coaching.domain.Muscle;
import com.s2000coaching.domain.MuscleGroup;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.ExerciseRepository;
import com.s2000coaching.repository.ExerciseSetCount;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.repository.SetLogRepository;
import com.s2000coaching.repository.WorkoutLogRepository;
import com.s2000coaching.web.dto.MuscleLoadResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MuscleLoadServiceTest {

	private static final ZoneId ISTANBUL = ZoneId.of("Europe/Istanbul");
	private static final LocalDate TODAY = LocalDate.of(2026, 12, 4);

	@Mock
	private SetLogRepository setLogs;
	@Mock
	private WorkoutLogRepository workoutLogs;
	@Mock
	private ExerciseRepository exercises;
	@Mock
	private MemberRepository members;

	private MuscleLoadService service;

	@BeforeEach
	void setUp() {
		Clock clock = Clock.fixed(TODAY.atTime(12, 0).atZone(ISTANBUL).toInstant(), ISTANBUL);
		service = new MuscleLoadService(setLogs, workoutLogs, exercises, members, clock);
	}

	private static Exercise exercise(String name, MuscleGroup group, Map<Muscle, Integer> shares) {
		Exercise exercise = new Exercise(UUID.randomUUID(), name, group, null, null, Instant.now());
		exercise.setMuscles(shares);
		return exercise;
	}

	private static double setsOf(MuscleLoadResponse response, Muscle muscle) {
		return response.muscles().stream().filter(entry -> entry.muscle() == muscle).findFirst().orElseThrow().sets();
	}

	@Nested
	class ForMember {

		@Test
		void shouldCountTheFocusFullyAndHelpersByTheirShareOfIt() {
			UUID memberId = UUID.randomUUID();
			Exercise bench = exercise("Hareket", MuscleGroup.GOGUS,
					Map.of(Muscle.GOGUS, 50, Muscle.TRICEPS, 25, Muscle.ON_OMUZ, 25));
			Exercise pushdown = exercise("Hareket", MuscleGroup.KOL, Map.of(Muscle.TRICEPS, 100));
			LocalDate from = TODAY.minusDays(6);
			when(setLogs.setsPerExerciseSince(memberId, from)).thenReturn(List.of(
					new ExerciseSetCount(bench.getId(), 4), new ExerciseSetCount(pushdown.getId(), 3)));
			when(exercises.findAllById(any())).thenReturn(List.of(bench, pushdown));
			when(workoutLogs.countSince(memberId, from)).thenReturn(2L);

			MuscleLoadResponse response = service.forMember(memberId, 7);

			assertThat(response.from()).isEqualTo(from);
			assertThat(response.to()).isEqualTo(TODAY);
			assertThat(response.workouts()).isEqualTo(2);
			assertThat(setsOf(response, Muscle.GOGUS)).isEqualTo(4.0);
			assertThat(setsOf(response, Muscle.TRICEPS)).isEqualTo(5.0);
			assertThat(setsOf(response, Muscle.ON_OMUZ)).isEqualTo(2.0);
			assertThat(response.muscles().get(0).muscle()).isEqualTo(Muscle.TRICEPS);
		}

		@Test
		void shouldListEveryMuscleWithZeroWhenNothingWasLogged() {
			UUID memberId = UUID.randomUUID();
			when(setLogs.setsPerExerciseSince(any(), any())).thenReturn(List.of());
			when(exercises.findAllById(any())).thenReturn(List.of());

			MuscleLoadResponse response = service.forMember(memberId, 30);

			assertThat(response.muscles()).hasSize(Muscle.values().length)
					.allSatisfy(entry -> assertThat(entry.sets()).isZero());
			assertThat(response.from()).isEqualTo(TODAY.minusDays(29));
		}

		@Test
		void shouldReadTheSplitFromTheNameForAnExerciseWithoutOne() {
			UUID memberId = UUID.randomUUID();
			Exercise chestPress = exercise("Chest Press", null, Map.of());
			when(setLogs.setsPerExerciseSince(any(), any()))
					.thenReturn(List.of(new ExerciseSetCount(chestPress.getId(), 6)));
			when(exercises.findAllById(any())).thenReturn(List.of(chestPress));

			MuscleLoadResponse response = service.forMember(memberId, 7);

			assertThat(setsOf(response, Muscle.GOGUS)).isEqualTo(6.0);
			assertThat(setsOf(response, Muscle.ON_OMUZ)).isEqualTo(2.0);
			assertThat(setsOf(response, Muscle.TRICEPS)).isEqualTo(2.0);
		}

		@Test
		void shouldCountNothingForAnExerciseThatWorksNoMuscle() {
			UUID memberId = UUID.randomUUID();
			Exercise burpee = exercise("Burpee", MuscleGroup.TUM_VUCUT, Map.of());
			when(setLogs.setsPerExerciseSince(any(), any())).thenReturn(List.of(new ExerciseSetCount(burpee.getId(), 5)));
			when(exercises.findAllById(any())).thenReturn(List.of(burpee));

			assertThat(service.forMember(memberId, 7).muscles()).allSatisfy(entry -> assertThat(entry.sets()).isZero());
		}

		@Test
		void shouldRefuseADayCountOutOfRange() {
			assertThatThrownBy(() -> service.forMember(UUID.randomUUID(), 0)).isInstanceOf(BadRequestException.class);
			assertThatThrownBy(() -> service.forMember(UUID.randomUUID(), 91)).isInstanceOf(BadRequestException.class);
			verify(setLogs, never()).setsPerExerciseSince(any(), any());
		}
	}

	@Test
	void shouldAnswerNotFoundForAStudentWhoDoesNotExist() {
		UUID memberId = UUID.randomUUID();
		when(members.existsById(memberId)).thenReturn(false);

		assertThatThrownBy(() -> service.forStudent(memberId, 7)).isInstanceOf(NotFoundException.class);
	}
}
