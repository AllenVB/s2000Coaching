package com.s2000coaching.repository;

import com.s2000coaching.domain.MonthlyRecord;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MonthlyRecordRepository extends JpaRepository<MonthlyRecord, UUID> {

	/** Newest first. */
	List<MonthlyRecord> findAllByMemberIdOrderByRecordedOnDesc(UUID memberId);

	boolean existsByMemberIdAndRecordedOn(UUID memberId, java.time.LocalDate recordedOn);

	void deleteAllByMemberId(UUID memberId);

	/** The days from {@code from} to {@code to} this member has a row for. */
	@org.springframework.data.jpa.repository.Query("select x.recordedOn from MonthlyRecord x where x.member.id = :memberId and x.recordedOn between :from and :to")
	List<java.time.LocalDate> findDaysBetween(@org.springframework.data.repository.query.Param("memberId") UUID memberId,
			@org.springframework.data.repository.query.Param("from") java.time.LocalDate from,
			@org.springframework.data.repository.query.Param("to") java.time.LocalDate to);

	@org.springframework.data.jpa.repository.Query("select r.member.id, max(r.recordedOn) from MonthlyRecord r group by r.member.id")
	List<Object[]> latestRecordedOnPerMember();

	/** The newest month each member filled in, in one pass for the reminder job. */
	@org.springframework.data.jpa.repository.Query("select r.member.id, max(r.period) from MonthlyRecord r group by r.member.id")
	List<Object[]> latestPeriodPerMember();
}
