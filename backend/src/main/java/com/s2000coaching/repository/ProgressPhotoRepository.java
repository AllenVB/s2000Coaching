package com.s2000coaching.repository;

import com.s2000coaching.domain.ProgressPhoto;
import com.s2000coaching.domain.PhotoPose;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProgressPhotoRepository extends JpaRepository<ProgressPhoto, UUID> {

	List<ProgressPhoto> findAllByMemberIdOrderByTakenOnDesc(UUID memberId);

	long countByMemberId(UUID memberId);

	boolean existsByMemberIdAndPoseAndTakenOnBetween(UUID memberId, PhotoPose pose, LocalDate from, LocalDate to);

	void deleteAllByMemberId(UUID memberId);

	/** The next batch of files after {@code after}, in id order, so a long pass never holds every row at once. */
	@Query("""
			select new com.s2000coaching.repository.StoredFileRef(p.id, p.storageKey)
			from ProgressPhoto p where p.id > :after order by p.id
			""")
	List<StoredFileRef> findFilesAfter(@Param("after") UUID after, Pageable batch);
}
