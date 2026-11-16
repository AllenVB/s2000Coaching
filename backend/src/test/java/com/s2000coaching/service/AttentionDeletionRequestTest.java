package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.service.AttentionScorer.Item;
import com.s2000coaching.service.AttentionScorer.Reason;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class AttentionDeletionRequestTest {

	private static Member member(String name) {
		Member member = new Member(UUID.randomUUID(), name + "@example.com", name, "+905551112233", 175,
				new BigDecimal("70"), "x", MemberStatus.ACTIVE, Instant.now());
		member.requestDeletion(Instant.now());
		return member;
	}

	@Test
	void shouldPutARequestFirstOnAnExistingItemAndAddMembersWithNothingElseGoingOn() {
		Member flagged = member("Ali");
		Member quiet = member("Veli");
		Item existing = new Item(flagged.getId(), "Ali", 4, List.of(new Reason("MESSAGE", "Cevap bekleyen mesajı var", 4)));
		Item other = new Item(UUID.randomUUID(), "Can", 3, List.of(new Reason("CHECK_IN", "x", 3)));

		List<Item> items = AttentionService.withDeletionRequests(List.of(existing, other), List.of(flagged, quiet));

		Item ali = items.stream().filter(item -> item.memberId().equals(flagged.getId())).findFirst().orElseThrow();
		assertThat(ali.reasons()).extracting(Reason::code).containsExactly("DELETION_REQUEST", "MESSAGE");
		assertThat(ali.score()).isGreaterThan(other.score());
		Item veli = items.stream().filter(item -> item.memberId().equals(quiet.getId())).findFirst().orElseThrow();
		assertThat(veli.reasons()).extracting(Reason::code).containsExactly("DELETION_REQUEST");
		assertThat(items).hasSize(3);
	}

	@Test
	void shouldKeepTheFirstRequestDateAndForgetItWhenWithdrawn() {
		Member member = member("Ayşe");
		Instant first = member.getDeletionRequestedAt();
		member.requestDeletion(first.plusSeconds(3600));
		assertThat(member.getDeletionRequestedAt()).isEqualTo(first);
		member.withdrawDeletionRequest();
		assertThat(member.getDeletionRequestedAt()).isNull();
	}
}
