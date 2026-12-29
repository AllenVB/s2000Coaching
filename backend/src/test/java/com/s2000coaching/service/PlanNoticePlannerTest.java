package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.service.PlanNoticePlanner.Kind;
import com.s2000coaching.service.PlanNoticePlanner.Pending;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class PlanNoticePlannerTest {

	private static final Instant SETTLED_BEFORE = Instant.parse("2026-12-29T09:00:00Z");
	private static final Instant EARLIER = SETTLED_BEFORE.minusSeconds(60);
	private static final Instant LATER = SETTLED_BEFORE.plusSeconds(60);

	private final UUID member = UUID.randomUUID();

	private Pending plan(Kind kind, UUID memberId, Instant updatedAt, boolean hasContent) {
		return new Pending(kind, UUID.randomUUID(), memberId, updatedAt, hasContent);
	}

	@Nested
	class Due {

		@Test
		void shouldTellTheMemberOnceForAllTheirPlansWhenTheCoachIsDone() {
			var notices = PlanNoticePlanner.due(List.of(plan(Kind.NUTRITION, member, EARLIER, true),
					plan(Kind.TRAINING, member, EARLIER, true)), SETTLED_BEFORE);

			assertThat(notices).singleElement().satisfies(notice -> {
				assertThat(notice.memberId()).isEqualTo(member);
				assertThat(notice.plans()).extracting(Pending::kind).containsExactly(Kind.TRAINING, Kind.NUTRITION);
			});
		}

		@Test
		void shouldWaitWhileAnyOfTheMembersPlansIsStillBeingEdited() {
			var notices = PlanNoticePlanner.due(List.of(plan(Kind.TRAINING, member, EARLIER, true),
					plan(Kind.NUTRITION, member, LATER, false)), SETTLED_BEFORE);

			assertThat(notices).isEmpty();
		}

		@Test
		void shouldNotAnnounceAnEmptyPlanNorLetItHoldBackAWrittenOne() {
			UUID other = UUID.randomUUID();
			var notices = PlanNoticePlanner.due(List.of(plan(Kind.TRAINING, member, EARLIER, false),
					plan(Kind.CARDIO, member, EARLIER, true), plan(Kind.TRAINING, other, EARLIER, false)), SETTLED_BEFORE);

			assertThat(notices).singleElement()
					.satisfies(notice -> assertThat(notice.plans()).extracting(Pending::kind).containsExactly(Kind.CARDIO));
		}

		@Test
		void shouldKeepMembersApart() {
			UUID other = UUID.randomUUID();
			var notices = PlanNoticePlanner.due(List.of(plan(Kind.TRAINING, member, LATER, true),
					plan(Kind.TRAINING, other, EARLIER, true)), SETTLED_BEFORE);

			assertThat(notices).extracting(PlanNoticePlanner.Notice::memberId).containsExactly(other);
		}
	}

	@Nested
	class Words {

		@Test
		void shouldNameThePlansInOneSentence() {
			assertThat(PlanNoticePlanner.title(List.of(Kind.TRAINING))).isEqualTo("Koçun yeni antrenman planını hazırladı");
			assertThat(PlanNoticePlanner.title(List.of(Kind.NUTRITION, Kind.TRAINING)))
					.isEqualTo("Koçun yeni antrenman ve beslenme planını hazırladı");
			assertThat(PlanNoticePlanner.title(List.of(Kind.TRAINING, Kind.NUTRITION, Kind.CARDIO)))
					.isEqualTo("Koçun yeni antrenman, beslenme ve kardiyo planını hazırladı");
		}

		@Test
		void shouldOpenTheTabOfTheFirstPlanNamed() {
			assertThat(PlanNoticePlanner.path(List.of(Kind.CARDIO, Kind.NUTRITION))).isEqualTo("/uye/planlarim?sekme=beslenme");
		}
	}
}
