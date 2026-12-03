package com.s2000coaching.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.CoachAccount;
import com.s2000coaching.domain.CoachDeviceToken;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class CoachDeviceTokenRepositoryTest {

	@Autowired
	private CoachDeviceTokenRepository repository;

	@Autowired
	private EntityManager entityManager;

	private CoachAccount coach(String email) {
		var coach = new CoachAccount(UUID.randomUUID(), email, "hash", "Koç", Instant.now());
		entityManager.persist(coach);
		return coach;
	}

	@Test
	void shouldFindAPhoneByItsToken() {
		var coach = coach("koc-cihaz-1@example.com");
		repository.save(new CoachDeviceToken(UUID.randomUUID(), coach.getId(), "IOS", "abc123", Instant.now()));
		entityManager.flush();

		assertThat(repository.findByToken("abc123")).get().extracting(CoachDeviceToken::getCoachId).isEqualTo(coach.getId());
		assertThat(repository.findByToken("other")).isEmpty();
	}

	@Test
	void shouldDeleteThePhoneOnlyForTheCoachItBelongsTo() {
		var owner = coach("koc-cihaz-2@example.com");
		var someoneElse = coach("koc-cihaz-3@example.com");
		repository.save(new CoachDeviceToken(UUID.randomUUID(), owner.getId(), "ANDROID", "token-xyz", Instant.now()));
		entityManager.flush();

		repository.deleteByTokenAndCoachId("token-xyz", someoneElse.getId());
		entityManager.flush();
		assertThat(repository.findByToken("token-xyz")).isPresent();

		repository.deleteByTokenAndCoachId("token-xyz", owner.getId());
		entityManager.flush();
		assertThat(repository.findByToken("token-xyz")).isEmpty();
	}
}
