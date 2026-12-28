package com.s2000coaching.service;

import com.s2000coaching.domain.Member;
import com.s2000coaching.exception.BadRequestException;
import com.s2000coaching.repository.OrderRepository;
import com.s2000coaching.web.dto.MemberResponse;
import com.s2000coaching.web.dto.MessageResponse;
import com.s2000coaching.web.dto.OrderSummaryResponse;
import com.s2000coaching.web.dto.ProgressPhotoResponse;
import com.s2000coaching.web.dto.WeeklyNutritionResponse;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

/**
 * "Verilerimi indir": everything the site keeps about a member, for them (KVKK article 11, the right to know and to
 * obtain what is processed). One ZIP: {@code verilerim.json} with every record, {@code BENIOKU.txt} saying what is
 * where, and the member's own files (progress photos, weekly food photos, the photos and voice messages in their
 * thread). It is written straight to the response, a file at a time, so a member with many photos does not fill the
 * server's memory.
 *
 * <p>Read only: reading the thread here marks nothing read. The coach's private notes about the member are not part of
 * it; they are the coach's working notes, not something the member entered or was shown.
 */
@Service
public class MemberDataExportService {

	private static final Logger log = LoggerFactory.getLogger(MemberDataExportService.class);
	/** Building the file reads every photo; a few a day is plenty for a person and stops a loop. */
	static final int MAX_PER_HOUR = 3;

	private final ObjectMapper objectMapper;
	private final Clock clock;
	private final HourlyLimiter limiter = new HourlyLimiter(MAX_PER_HOUR);
	private final MembershipService memberships;
	private final OrderRepository orders;
	private final QuestionnaireService questionnaire;
	private final MeasurementService measurements;
	private final CheckInService checkIns;
	private final DailyMoodService moods;
	private final WorkoutLogService workouts;
	private final ExerciseRecordService exerciseRecords;
	private final NutritionPlanService nutritionPlans;
	private final CardioPlanService cardioPlans;
	private final MemberIntakeService intake;
	private final WeeklyNutritionService weeklyNutrition;
	private final MemberActivityService activity;
	private final MonthlyRecordService monthlyRecords;
	private final FormCheckService formChecks;
	private final MessageService messages;
	private final MessageAttachmentService messageFiles;
	private final MemberNotificationService notifications;
	private final AppointmentService appointments;
	private final SuccessStoryService stories;
	private final ProgressPhotoService photos;
	private final MealPhotoService mealPhotos;

	public MemberDataExportService(ObjectMapper objectMapper, Clock clock, MembershipService memberships,
			OrderRepository orders, QuestionnaireService questionnaire, MeasurementService measurements,
			CheckInService checkIns, DailyMoodService moods, WorkoutLogService workouts,
			ExerciseRecordService exerciseRecords,
			NutritionPlanService nutritionPlans, CardioPlanService cardioPlans, MemberIntakeService intake,
			WeeklyNutritionService weeklyNutrition, MemberActivityService activity, MonthlyRecordService monthlyRecords,
			FormCheckService formChecks, MessageService messages, MessageAttachmentService messageFiles,
			MemberNotificationService notifications, AppointmentService appointments, SuccessStoryService stories,
			ProgressPhotoService photos, MealPhotoService mealPhotos) {
		this.objectMapper = objectMapper;
		this.clock = clock;
		this.memberships = memberships;
		this.orders = orders;
		this.questionnaire = questionnaire;
		this.measurements = measurements;
		this.checkIns = checkIns;
		this.moods = moods;
		this.workouts = workouts;
		this.exerciseRecords = exerciseRecords;
		this.nutritionPlans = nutritionPlans;
		this.cardioPlans = cardioPlans;
		this.intake = intake;
		this.weeklyNutrition = weeklyNutrition;
		this.activity = activity;
		this.monthlyRecords = monthlyRecords;
		this.formChecks = formChecks;
		this.messages = messages;
		this.messageFiles = messageFiles;
		this.notifications = notifications;
		this.appointments = appointments;
		this.stories = stories;
		this.photos = photos;
		this.mealPhotos = mealPhotos;
	}

	/** Called before the response starts, so a refusal is still an ordinary 400. */
	public void checkAllowed(Member member) {
		if (!limiter.tryAcquire(member.getId().toString(), Instant.now(clock))) {
			throw new BadRequestException("Verilerini kısa süre önce indirdin; birazdan tekrar dene.");
		}
	}

	public void write(Member member, OutputStream out) throws IOException {
		var id = member.getId();
		List<ProgressPhotoResponse> progressPhotos = photos.listForMember(id);
		List<WeeklyNutritionResponse> weeks = weeklyNutrition.list(id);
		List<com.s2000coaching.web.dto.MealPhotoResponse> meals = mealPhotos.list(id);
		List<MessageResponse> thread = messages.threadForExport(id);

		Map<String, Object> data = new LinkedHashMap<>();
		data.put("olusturulma", Instant.now(clock));
		data.put("profil", MemberResponse.from(member));
		data.put("uyelikler", memberships.list(id));
		data.put("siparisler", orders.findAllByMemberIdOrderByCreatedAtDesc(id).stream().map(OrderSummaryResponse::from).toList());
		data.put("saglikAnketi", questionnaire.get(id));
		data.put("olcumler", measurements.listForMember(id));
		data.put("aylikKayitlar", monthlyRecords.list(id));
		data.put("haftalikTakip", checkIns.listForMember(id));
		data.put("gunlukDurum", moods.allOf(id));
		data.put("antrenmanKayitlari", workouts.listLogs(id));
		data.put("gelisimKayitlari", exerciseRecords.list(id));
		data.put("gunlukYemekKayitlari", intake.listForMember(id));
		data.put("haftalikBeslenme", weeks);
		data.put("adimVeAktivite", activity.listForMember(id));
		data.put("formKontrolleri", formChecks.listForMember(id));
		data.put("mesajlar", thread);
		data.put("bildirimler", notifications.list(id));
		data.put("randevular", appointments.bookingsOf(id));
		data.put("basariHikayeleri", stories.listOwn(member));
		data.put("ilerlemeFotograflari", progressPhotos);
		data.put("ogunFotograflari", meals);
		Map<String, Object> plans = new LinkedHashMap<>();
		plans.put("antrenman", workouts.findActivePlan(id).orElse(null));
		plans.put("beslenme", nutritionPlans.findActivePlan(id).orElse(null));
		plans.put("kardiyo", cardioPlans.findActivePlan(id).orElse(null));
		data.put("guncelPlanlar", plans);

		int files = 0;
		try (ZipOutputStream zip = new ZipOutputStream(out, StandardCharsets.UTF_8)) {
			put(zip, "BENIOKU.txt", README.getBytes(StandardCharsets.UTF_8));
			put(zip, "verilerim.json", objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(data));
			for (ProgressPhotoResponse photo : progressPhotos) {
				var stored = photos.readOwn(member, photo.id());
				files += copy(zip, "fotograflar/ilerleme/" + photo.takenOn() + "-" + photo.pose() + "-" + shortId(photo.id())
						+ extension(stored.contentType()), stored.content());
			}
			for (WeeklyNutritionResponse week : weeks) {
				if (week.hasPhoto()) {
					var stored = weeklyNutrition.readOwnPhoto(member, week.id());
					files += copy(zip, "fotograflar/haftalik-beslenme/" + week.weekStart() + "-" + shortId(week.id())
							+ extension(stored.contentType()), stored.content());
				}
			}
			for (var meal : meals) {
				var stored = mealPhotos.readOwn(member, meal.id(), false);
				files += copy(zip, "fotograflar/ogunler/" + meal.eatenOn() + "-" + meal.slot() + "-" + shortId(meal.id())
						+ extension(stored.contentType()), stored.content());
			}
			for (MessageResponse message : thread) {
				if (message.attachment() != null) {
					var stored = messageFiles.readAsMember(member, message.id());
					String who = message.sender() == com.s2000coaching.domain.MessageSender.COACH ? "koc" : "ben";
					files += copy(zip, "mesaj-dosyalari/" + message.createdAt().toString().substring(0, 10) + "-" + who + "-"
							+ shortId(message.id()) + extension(stored.contentType()), stored.content());
				}
			}
		}
		// Counts only, like every other log line about a member's data.
		log.info("Veri dışa aktarımı hazırlandı: {} dosya.", files);
	}

	private static void put(ZipOutputStream zip, String name, byte[] bytes) throws IOException {
		zip.putNextEntry(new ZipEntry(name));
		zip.write(bytes);
		zip.closeEntry();
	}

	private static int copy(ZipOutputStream zip, String name, InputStream content) throws IOException {
		try (content) {
			zip.putNextEntry(new ZipEntry(name));
			content.transferTo(zip);
			zip.closeEntry();
			return 1;
		}
	}

	private static String shortId(java.util.UUID id) {
		return id.toString().substring(0, 8);
	}

	static String extension(String contentType) {
		String type = contentType == null ? "" : contentType.toLowerCase(java.util.Locale.ROOT);
		if (type.startsWith("image/jpeg")) return ".jpg";
		if (type.startsWith("image/png")) return ".png";
		if (type.startsWith("image/webp")) return ".webp";
		if (type.startsWith("audio/webm")) return ".webm";
		if (type.startsWith("audio/mp4") || type.startsWith("audio/x-m4a")) return ".m4a";
		if (type.startsWith("audio/mpeg")) return ".mp3";
		if (type.startsWith("audio/ogg")) return ".ogg";
		if (type.startsWith("audio/aac")) return ".aac";
		return "";
	}

	static final String README = """
			Süleyman Emre ARLI Koçluk — kişisel verilerin

			Bu dosya, hesabınla ilgili sitede tutulan verilerin bir kopyasıdır (KVKK madde 11).

			verilerim.json      Bütün kayıtların: profil, üyelik ve siparişler, sağlık anketi, ölçümler,
			                    aylık kayıtlar, haftalık takip, günlük durum, antrenman, gelişim (1RM) ve beslenme kayıtları,
			                    adım/aktivite, form kontrolleri, koçunla yazışmaların, bildirimler, randevular,
			                    başarı hikâyesi onayların ve şu anki planların. Her metin düzenleyicisiyle açılır.
			fotograflar/        İlerleme fotoğrafların, haftalık beslenme ve öğün fotoğrafların.
			mesaj-dosyalari/    Yazışmandaki fotoğraf ve sesli mesajlar ("ben": senin gönderdiklerin,
			                    "koc": koçunun gönderdikleri).

			Verilerinin düzeltilmesini ya da silinmesini istersen koçuna yaz ya da
			Profil → Güvenlik → "Hesabımı sil" ile talepte bulun.
			""";
}
