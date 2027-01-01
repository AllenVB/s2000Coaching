package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.s2000coaching.TestcontainersConfiguration;
import com.s2000coaching.domain.Member;
import com.s2000coaching.domain.MemberStatus;
import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.repository.MemberRepository;
import com.s2000coaching.web.dto.CreateFormCheckRequest;
import com.s2000coaching.web.dto.ReplyQueueItem;
import com.s2000coaching.web.dto.ReplyQueueItem.Kind;
import com.s2000coaching.web.dto.UpsertCheckInRequest;
import com.s2000coaching.web.dto.UpsertMeasurementRequest;
import com.s2000coaching.web.dto.UpsertMonthlyRecordRequest;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** The coach's reply queue and the limit on body checks, against a real database. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class ReplyQueueIntegrationTest {

	@Autowired
	private ReplyQueueService queue;
	@Autowired
	private MessageService messages;
	@Autowired
	private CheckInService checkIns;
	@Autowired
	private FormCheckService formChecks;
	@Autowired
	private AttentionService attention;
	@Autowired
	private AdminDashboardService dashboard;
	@Autowired
	private MeasurementService measurements;
	@Autowired
	private MonthlyRecordService monthlyRecords;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private Clock clock;

	private Member member;
	private LocalDate today;

	@BeforeEach
	void aMember() {
		today = LocalDate.now(clock);
		member = new Member(UUID.randomUUID(), UUID.randomUUID() + "@example.com", "Sıra Üye", "", 180,
				new BigDecimal("80.00"), "yok", MemberStatus.ACTIVE, Instant.now());
		member.assignMemberNumber(ThreadLocalRandom.current().nextInt(50_000, 99_999));
		member.grantHealthDataConsent(Instant.now());
		member = memberRepository.save(member);
	}

	private List<ReplyQueueItem> mine() {
		return queue.load().stream().filter(item -> item.memberId().equals(member.getId())).toList();
	}

	private List<String> reasons() {
		return attention.load().items().stream().filter(item -> item.memberId().equals(member.getId()))
				.flatMap(item -> item.reasons().stream()).map(AttentionScorer.Reason::code).toList();
	}

	@Test
	void shouldListWhatWaitsLongestFirstAndDropWhatIsAnswered() {
		messages.sendAsMember(member, "Merhaba");
		messages.sendAsMember(member, "Bir sorum var");
		var checkIn = checkIns.save(member, new UpsertCheckInRequest(today, 4, 2, 3, 3, null, "Dizim ağrıyor"));
		var video = formChecks.create(member, new CreateFormCheckRequest("Squat", "https://youtu.be/dQw4w9WgXcQ", null));

		List<ReplyQueueItem> waiting = mine();

		assertThat(waiting).extracting(ReplyQueueItem::kind).containsExactly(Kind.MESSAGE, Kind.CHECK_IN, Kind.FORM_CHECK);
		assertThat(waiting.getFirst().messages()).extracting(message -> message.body()).containsExactly("Merhaba", "Bir sorum var");
		assertThat(waiting.get(1).checkIn().note()).isEqualTo("Dizim ağrıyor");
		assertThat(waiting.get(2).formCheck().video().id()).isEqualTo("dQw4w9WgXcQ");
		assertThat(reasons()).contains("MESSAGE", "CHECK_IN", "FORM_CHECK");

		checkIns.reply(checkIn.id(), "Dinlendir");
		formChecks.reply(video.id(), "Daha derin");
		messages.answer(member.getId(), "Sor bakalım", waiting.getFirst().messages().getLast().createdAt());

		assertThat(mine()).isEmpty();
		assertThat(messages.threadForExport(member.getId())).extracting(message -> message.body())
				.containsExactly("Merhaba", "Bir sorum var", "Sor bakalım");
	}

	@Test
	void shouldKeepAMessageThatCameWhileTheCoachWasWritingAndAllowNoReply() {
		messages.sendAsMember(member, "Birinci");
		Instant seen = mine().getFirst().messages().getLast().createdAt();
		messages.sendAsMember(member, "İkinci");

		messages.answer(member.getId(), " ", seen);

		assertThat(mine()).singleElement().satisfies(item -> assertThat(item.messages())
				.extracting(message -> message.body()).containsExactly("İkinci"));
		assertThat(messages.threadForExport(member.getId())).hasSize(2);
	}

	@Test
	void shouldNotAskForAReplyToAWeekWithoutANote() {
		checkIns.save(member, new UpsertCheckInRequest(today, 4, 2, 3, 3, null, null));

		assertThat(mine()).isEmpty();
		assertThat(reasons()).doesNotContain("CHECK_IN");
	}

	@Test
	void shouldHoldThreeChecksAMonthWhetherWeightOrTable() {
		LocalDate month = today.minusMonths(1).withDayOfMonth(1);
		measurements.save(member, weight(month));
		monthlyRecords.create(member.getId(), table(month));
		monthlyRecords.create(member.getId(), table(month.plusDays(14)));
		measurements.save(member, weight(month.plusDays(20)));

		assertThatThrownBy(() -> measurements.save(member, weight(month.plusDays(25)))).isInstanceOf(ConflictException.class);
		assertThatThrownBy(() -> monthlyRecords.create(member.getId(), table(month.plusDays(25)))).isInstanceOf(ConflictException.class);
		// A correction of one of the three days still goes through.
		assertThat(measurements.save(member, weight(month.plusDays(14))).measuredOn()).isEqualTo(month.plusDays(14));
	}

	@Test
	void shouldCountATableAsACheckOnTheDashboard() {
		assertThat(stale()).contains(member.getId());

		monthlyRecords.create(member.getId(), table(today));

		assertThat(stale()).doesNotContain(member.getId());
	}

	private List<UUID> stale() {
		return dashboard.load().staleMembers().stream().map(row -> row.id()).toList();
	}

	private static UpsertMeasurementRequest weight(LocalDate day) {
		return new UpsertMeasurementRequest(day, new BigDecimal("80.0"), null, null, null, null, null, null);
	}

	private static UpsertMonthlyRecordRequest table(LocalDate day) {
		return new UpsertMonthlyRecordRequest(null, day, null, new BigDecimal("80"), null, null, null, null,
				new BigDecimal("86"), null, null);
	}
}
