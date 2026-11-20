package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class MemberDataExportServiceTest {

	@Test
	void namesFilesByWhatTheyAre() {
		assertThat(MemberDataExportService.extension("image/jpeg")).isEqualTo(".jpg");
		assertThat(MemberDataExportService.extension("audio/webm;codecs=opus")).isEqualTo(".webm");
		assertThat(MemberDataExportService.extension("audio/mp4")).isEqualTo(".m4a");
		assertThat(MemberDataExportService.extension("application/octet-stream")).isEmpty();
		assertThat(MemberDataExportService.extension(null)).isEmpty();
	}

	@Test
	void theReadmeExplainsEveryFolder() {
		assertThat(MemberDataExportService.README).contains("verilerim.json", "fotograflar/", "mesaj-dosyalari/", "KVKK");
	}
}
