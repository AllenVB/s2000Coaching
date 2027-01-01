package com.s2000coaching.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.s2000coaching.exception.UnauthorizedException;
import com.s2000coaching.service.CoachAuthService;
import com.s2000coaching.service.MemberAuthService;
import com.s2000coaching.service.MessageService;
import com.s2000coaching.service.ReplyQueueService;
import com.s2000coaching.web.dto.ReplyQueueItem;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@WebMvcTest(AdminReplyQueueController.class)
class AdminReplyQueueControllerTest {

	private static final String COACH = "Bearer coach-token";
	private static final UUID MEMBER = UUID.randomUUID();

	@Autowired
	private MockMvcTester mvc;
	@MockitoBean
	private ReplyQueueService queueService;
	@MockitoBean
	private MessageService messageService;
	@MockitoBean
	private MemberAuthService memberAuthService;
	@MockitoBean
	private CoachAuthService coachAuthService;

	@BeforeEach
	void stubCoachSession() {
		doThrow(new UnauthorizedException("Oturum yok.")).when(coachAuthService).requireCoach(any());
		doReturn(null).when(coachAuthService).requireCoach(COACH);
	}

	@Test
	void shouldGiveTheQueueToTheCoachOnly() {
		when(queueService.load()).thenReturn(List.of(new ReplyQueueItem(ReplyQueueItem.Kind.MESSAGE, MEMBER, MEMBER,
				"Ahmet", Instant.parse("2027-01-01T09:00:00Z"), List.of(), null, null)));

		assertThat(mvc.get().uri("/api/admin/reply-queue").header(HttpHeaders.AUTHORIZATION, COACH)).hasStatusOk()
				.bodyJson().extractingPath("$[0].kind").isEqualTo("MESSAGE");
		assertThat(mvc.get().uri("/api/admin/reply-queue")).hasStatus(HttpStatus.UNAUTHORIZED);
	}

	@Test
	void shouldAnswerTheMessagesSeen() {
		var response = mvc.post().uri("/api/admin/reply-queue/messages/" + MEMBER).header(HttpHeaders.AUTHORIZATION, COACH)
				.contentType(MediaType.APPLICATION_JSON).content("{\"reply\":\"Tamam\",\"seenUntil\":\"2027-01-01T09:00:00.123456Z\"}");

		assertThat(response).hasStatus(HttpStatus.NO_CONTENT);
		verify(messageService).answer(MEMBER, "Tamam", Instant.parse("2027-01-01T09:00:00.123456Z"));
	}

	@Test
	void shouldAskWhatWasSeen() {
		var response = mvc.post().uri("/api/admin/reply-queue/messages/" + MEMBER).header(HttpHeaders.AUTHORIZATION, COACH)
				.contentType(MediaType.APPLICATION_JSON).content("{\"reply\":\"Tamam\"}");

		assertThat(response).hasStatus(HttpStatus.BAD_REQUEST);
		verifyNoInteractions(messageService);
	}
}
