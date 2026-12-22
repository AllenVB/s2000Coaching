package com.s2000coaching.repository;

import com.s2000coaching.domain.TrainingSystem;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrainingSystemRepository extends JpaRepository<TrainingSystem, UUID> {

	List<TrainingSystem> findAllByOrderByNameAsc();

	boolean existsByNameIgnoreCase(String name);
}
