package com.s2000coaching;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * The product speaks to people as "sen" — in the messages the server sends back, in the e-mails, in the reminders and
 * in the training suggestions. This reads the real source and fails, naming the file and the word, when a "siz" form
 * turns up again. The front end has the same rule in its own test.
 *
 * <p>Two files are left out on purpose. {@code QuestionnaireService} holds the PAR-Q health questions, a standard
 * screening instrument whose wording is formal and should not be reworded casually. {@code CoachAccountSeeder} writes to
 * the server log for whoever runs the server; it is not text a member or the coach reads in the product.
 */
class ToneOfVoiceTest {

	private static final Set<String> LEFT_ALONE = Set.of("QuestionnaireService.java", "CoachAccountSeeder.java");
	private static final Set<String> NOT_SIZ = Set.of("henüz", "deniz", "geniz");

	/** koçunuz, programınızı, yapabilirsiniz, kaydederseniz, şifreniz — also with a case ending: koçunuzla, e-postanıza. */
	private static final Pattern SIZ_ENDING = Pattern.compile(
			"(?<!\\p{L})\\p{L}*(?:ınız|iniz|unuz|ünüz|(?<=[aeıioöuü])n(?:ız|iz|uz|üz))"
					+ "(?:[ıiuü]|[ae]|[dt][ae]|[dt][ae]n|[dt][ae]ki|[ıiuü]n|l[ae]|[dt][ıiuü]r|ki)?(?!\\p{L})",
			Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

	private static final Pattern PRONOUN = Pattern.compile("(?<![\\p{L}.\\-_])(?:siz|sizin|sizi|sizden|sizinle|sizce)(?![\\p{L}_\\-])",
			Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

	/** The polite plural commands: "yazın", "girin". The "sen" form is the bare stem: "yaz", "gir". */
	private static final Pattern COMMAND = Pattern.compile("(?<!\\p{L})(?:girin|seçin|yazın|yapın|doldurun|yapıştırın|verin|bakın|"
			+ "kullanın|kaydedin|değiştirin|ekleyin|başlayın|edin|iletin|gönderin|belirleyin|yenileyin|düzeltin|bırakın|silin|"
			+ "deneyin|unutmayın|çekin|yükleyin|oluşturun|başlatın|bildirin|alın|geçin|bekleyin|isteyin|atayın|çıkarın|yükseltin)(?!\\p{L})",
			Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

	@Test
	void shouldSpeakAsSenEverywhereTheServerWritesToAPerson() throws IOException {
		List<String> found = new ArrayList<>();
		try (Stream<Path> files = Files.walk(Path.of("src/main/java"))) {
			for (Path file : files.filter(path -> path.toString().endsWith(".java")).toList()) {
				if (LEFT_ALONE.contains(file.getFileName().toString())) {
					continue;
				}
				String source = Files.readString(file);
				for (Pattern pattern : List.of(SIZ_ENDING, PRONOUN, COMMAND)) {
					Matcher matcher = pattern.matcher(source);
					while (matcher.find()) {
						if (!NOT_SIZ.contains(matcher.group().toLowerCase(java.util.Locale.ROOT))) {
							found.add(file.getFileName() + ": " + matcher.group());
						}
					}
				}
			}
		}

		assertThat(found).as("\"siz\" forms in text a person reads: say \"sen\" (yaz, not yazın; koçun, not koçunuz)").isEmpty();
	}
}
