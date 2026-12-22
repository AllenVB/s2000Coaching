package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.s2000coaching.domain.TrainingSystem;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.exception.NotFoundException;
import com.s2000coaching.repository.TrainingSystemRepository;
import com.s2000coaching.web.dto.SaveTrainingSystemRequest;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TrainingSystemServiceTest {

	@Mock
	private TrainingSystemRepository repository;

	private TrainingSystemService service;

	@BeforeEach
	void setUp() {
		service = new TrainingSystemService(repository);
	}

	@Test
	void shouldCreateASystemWithTrimmedStepsInOrder() {
		when(repository.existsByNameIgnoreCase("Piramit")).thenReturn(false);
		when(repository.save(any(TrainingSystem.class))).thenAnswer(call -> call.getArgument(0));

		var created = service.create(new SaveTrainingSystemRequest(" Piramit ", " Kilo artar. ", List.of(" 12 tekrar ", "8 tekrar")));

		assertThat(created.name()).isEqualTo("Piramit");
		assertThat(created.principle()).isEqualTo("Kilo artar.");
		assertThat(created.steps()).containsExactly("12 tekrar", "8 tekrar");
	}

	@Test
	void shouldRefuseASecondSystemWithTheSameName() {
		when(repository.existsByNameIgnoreCase("Piramit")).thenReturn(true);

		assertThatThrownBy(() -> service.create(new SaveTrainingSystemRequest("Piramit", "x", List.of("a"))))
				.isInstanceOf(ConflictException.class);
		verify(repository, never()).save(any());
	}

	@Test
	void shouldUpdateAndRefuseANameTakenByAnother() {
		TrainingSystem system = new TrainingSystem(UUID.randomUUID(), "Eski", "p", "a", Instant.now());
		when(repository.findById(system.getId())).thenReturn(Optional.of(system));
		when(repository.existsByNameIgnoreCase("Yeni")).thenReturn(false);
		when(repository.existsByNameIgnoreCase("Dolu")).thenReturn(true);

		var updated = service.update(system.getId(), new SaveTrainingSystemRequest("Yeni", "p2", List.of("b", "c")));
		assertThat(updated.name()).isEqualTo("Yeni");
		assertThat(updated.steps()).containsExactly("b", "c");

		assertThatThrownBy(() -> service.update(system.getId(), new SaveTrainingSystemRequest("Dolu", "p", List.of("a"))))
				.isInstanceOf(ConflictException.class);
	}

	@Test
	void shouldFindNoSystemForNullAndFailForAnUnknownId() {
		assertThat(service.findOrNull(null)).isNull();
		UUID unknown = UUID.randomUUID();
		when(repository.findById(unknown)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.findOrNull(unknown)).isInstanceOf(NotFoundException.class);
	}
}
