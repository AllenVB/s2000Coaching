package com.s2000coaching.analytics;

import com.s2000coaching.domain.Member;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.service.MemberDataEraser;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Ties a person's own sign-up or request to where they came from. Called only after somebody has just submitted a form
 * with their details; nothing here runs for a visitor who has given none.
 */
@Service
public class AcquisitionService implements MemberDataEraser {

	private final AcquisitionRepository repository;
	private final MemberRepository members;
	private final GeoLocator geoLocator;
	private final Clock clock;

	public AcquisitionService(AcquisitionRepository repository, MemberRepository members, GeoLocator geoLocator,
			Clock clock) {
		this.repository = repository;
		this.members = members;
		this.geoLocator = geoLocator;
		this.clock = clock;
	}

	@Transactional
	public void recordLead(UUID leadId, Source source, String clientAddress) {
		save("LEAD", leadId, source, clientAddress);
	}

	/** The sign-up response does not carry the new member's id, so the member is found by the e-mail just used. */
	@Transactional
	public void recordMemberByEmail(String email, Source source, String clientAddress) {
		if (email == null) {
			return;
		}
		members.findByEmail(email.trim().toLowerCase(java.util.Locale.ROOT)).map(Member::getId)
				.ifPresent((id) -> save("MEMBER", id, source, clientAddress));
	}

	@Transactional
	public void forget(UUID subjectId) {
		repository.deleteBySubject(subjectId);
	}

	@Override
	@Transactional
	public void eraseAllOf(UUID memberId) {
		repository.deleteBySubject(memberId);
	}

	private void save(String kind, UUID subjectId, Source source, String clientAddress) {
		// A failure to record where somebody came from must never fail their sign-up.
		try {
			repository.save(new Acquisition(UUID.randomUUID(), kind, subjectId, source,
					geoLocator.locate(clientAddress), Instant.now(clock)));
		}
		catch (RuntimeException ex) {
			org.slf4j.LoggerFactory.getLogger(AcquisitionService.class).warn("Kaynak bilgisi kaydedilemedi", ex);
		}
	}
}
