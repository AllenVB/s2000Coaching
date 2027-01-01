package com.s2000coaching.repository;

import com.s2000coaching.domain.Measurement;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MeasurementRepository extends JpaRepository<Measurement, UUID> {

	List<Measurement> findAllByMemberIdOrderByMeasuredOnDesc(UUID memberId);

	Optional<Measurement> findByMemberIdAndMeasuredOn(UUID memberId, LocalDate measuredOn);

	void deleteAllByMemberId(UUID memberId);

	/** The days from {@code from} to {@code to} this member has a row for. */
	@Query("select x.measuredOn from Measurement x where x.member.id = :memberId and x.measuredOn between :from and :to")
	List<LocalDate> findDaysBetween(@org.springframework.data.repository.query.Param("memberId") UUID memberId,
			@org.springframework.data.repository.query.Param("from") LocalDate from,
			@org.springframework.data.repository.query.Param("to") LocalDate to);

	/** Active members without a weight or a table of measures since {@code cutoff}. */
	@Query("""
			select m.id from Member m
			where m.status = com.s2000coaching.domain.MemberStatus.ACTIVE
			  and not exists (
			    select 1 from Measurement x
			    where x.member = m and x.measuredOn >= :cutoff
			  )
			  and not exists (
			    select 1 from MonthlyRecord r
			    where r.member = m and r.recordedOn >= :cutoff
			  )
			""")
	List<UUID> findActiveMemberIdsWithoutMeasurementSince(LocalDate cutoff);

	@Query("select m.member.id, max(m.measuredOn) from Measurement m group by m.member.id")
	List<Object[]> latestMeasuredOnPerMember();

	/** Every weight from {@code from} to {@code to}: (member id, day, kg). */
	@Query("select m.member.id, m.measuredOn, m.weightKg from Measurement m where m.measuredOn between :from and :to")
	List<Object[]> weightsBetween(@org.springframework.data.repository.query.Param("from") LocalDate from,
			@org.springframework.data.repository.query.Param("to") LocalDate to);
}
