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
import com.s2000coaching.repository.ExerciseDaySetCount;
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
			when(setLogs.setsPerExerciseAndDaySince(memberId, from)).thenReturn(List.of(
					new ExerciseDaySetCount(bench.getId(), TODAY, 4), new ExerciseDaySetCount(pushdown.getId(), TODAY, 3)));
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
			when(setLogs.setsPerExerciseAndDaySince(any(), any())).thenReturn(List.of());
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
			when(setLogs.setsPerExerciseAndDaySince(any(), any()))
					.thenReturn(List.of(new ExerciseDaySetCount(chestPress.getId(), TODAY, 6)));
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
			when(setLogs.setsPerExerciseAndDaySince(any(), any())).thenReturn(List.of(new ExerciseDaySetCount(burpee.getId(), TODAY, 5)));
			when(exercises.findAllById(any())).thenReturn(List.of(burpee));

			assertThat(service.forMember(memberId, 7).muscles()).allSatisfy(entry -> assertThat(entry.sets()).isZero());
		}

		@Test
		void shouldRefuseADayCountOutOfRange() {
			assertThatThrownBy(() -> service.forMember(UUID.randomUUID(), 0)).isInstanceOf(BadRequestException.class);
			assertThatThrownBy(() -> service.forMember(UUID.randomUUID(), 91)).isInstanceOf(BadRequestException.class);
			verify(setLogs, never()).setsPerExerciseAndDaySince(any(), any());
		}
	}

	@Test
	void shouldAnswerNotFoundForAStudentWhoDoesNotExist() {
		UUID memberId = UUID.randomUUID();
		when(members.existsById(memberId)).thenReturn(false);

		assertThatThrownBy(() -> service.forStudent(memberId, 7)).isInstanceOf(NotFoundException.class);
	}

	@Nested
	class Weeks {

		@Test
		void shouldCountFromTheMondayOfTheOldestWeek() {
			UUID memberId = UUID.randomUUID();
			// 2026-12-04 is a Friday: its week starts on Monday 2026-11-30, two weeks back is 2026-11-16.
			LocalDate from = LocalDate.of(2026, 11, 16);
			Exercise row = exercise("Barbell Row", MuscleGroup.SIRT, Map.of());
			when(setLogs.setsPerExerciseAndDaySince(memberId, from)).thenReturn(List.of(
					new ExerciseDaySetCount(row.getId(), LocalDate.of(2026, 11, 22), 4),
					new ExerciseDaySetCount(row.getId(), LocalDate.of(2026, 12, 1), 3)));
			when(exercises.findAllById(any())).thenReturn(List.of(row));
			when(workoutLogs.performedOnSince(memberId, from))
					.thenReturn(List.of(LocalDate.of(2026, 11, 22), LocalDate.of(2026, 12, 1)));

			var weeks = service.weeksForMember(memberId, 3).weeks();

			assertThat(weeks).extracting(week -> week.from())
					.containsExactly(from, LocalDate.of(2026, 11, 23), LocalDate.of(2026, 11, 30));
			assertThat(weeks.get(0).sets()).containsEntry(Muscle.KANAT, 4.0);
			assertThat(weeks.get(0).workouts()).isEqualTo(1);
			assertThat(weeks.get(1).sets()).isEmpty();
			assertThat(weeks.get(2).sets()).containsEntry(Muscle.KANAT, 3.0);
		}

		@Test
		void shouldRefuseAWeekCountOutOfRange() {
			assertThatThrownBy(() -> service.weeksForMember(UUID.randomUUID(), 0))
					.isInstanceOf(BadRequestException.class);
			assertThatThrownBy(() -> service.weeksForMember(UUID.randomUUID(), 27))
					.isInstanceOf(BadRequestException.class);
		}

		@Test
		void shouldAnswerNotFoundForTheWeeksOfAStudentWhoDoesNotExist() {
			UUID memberId = UUID.randomUUID();
			when(members.existsById(memberId)).thenReturn(false);

			assertThatThrownBy(() -> service.weeksForStudent(memberId, 8)).isInstanceOf(NotFoundException.class);
		}
	}
}
