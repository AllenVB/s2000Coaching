package com.s2000coaching.repository;

import com.s2000coaching.domain.AppointmentSlot;
import com.s2000coaching.domain.Member;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentSlotRepository extends JpaRepository<AppointmentSlot, UUID> {

	List<AppointmentSlot> findAllByStartsAtGreaterThanEqualOrderByStartsAtAsc(Instant from);

	List<AppointmentSlot> findAllByMemberIsNullAndStartsAtGreaterThanEqualOrderByStartsAtAsc(Instant from);

	List<AppointmentSlot> findAllByMemberIdAndStartsAtGreaterThanEqualOrderByStartsAtAsc(UUID memberId, Instant from);

	boolean existsByStartsAt(Instant startsAt);

	/** Books a slot only if it is still open: 1 means this member got it. */
	@Modifying(clearAutomatically = true)
	@Query("update AppointmentSlot s set s.member = :member, s.bookedAt = :now where s.id = :id and s.member is null")
	int book(@Param("id") UUID id, @Param("member") Member member, @Param("now") Instant now);

	/** Gives a booking back: the slot is open again, without the old meeting link. */
	@Modifying(clearAutomatically = true)
	@Query("update AppointmentSlot s set s.member = null, s.bookedAt = null, s.meetingLink = null where s.id = :id and s.member.id = :memberId")
	int release(@Param("id") UUID id, @Param("memberId") UUID memberId);

	/** For the attention list: booked, still ahead, and the coach has not said where to meet. */
	@Query("select s from AppointmentSlot s where s.member is not null and s.meetingLink is null and s.startsAt >= :now")
	List<AppointmentSlot> findBookedWithoutLink(@Param("now") Instant now);

	@Modifying
	@Query("update AppointmentSlot s set s.member = null, s.bookedAt = null, s.meetingLink = null where s.member.id = :memberId and s.startsAt >= :now")
	int releaseFutureOf(@Param("memberId") UUID memberId, @Param("now") Instant now);

	@Modifying
	@Query("delete from AppointmentSlot s where s.member.id = :memberId")
	int deleteBookedBy(@Param("memberId") UUID memberId);
}
