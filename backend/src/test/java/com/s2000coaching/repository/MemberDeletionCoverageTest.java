package com.s2000coaching.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.s2000coaching.TestcontainersConfiguration;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.context.annotation.Import;

/**
 * Only the coach can delete an account, and deleting one has to leave nothing behind: a table that points at
 * {@code member(id)} and that {@code MemberService.deleteMember} does not clear makes the delete fail on its foreign
 * key, or, worse, leaves a member's health data in place after they were removed.
 *
 * <p>This does not exercise the deletion. It pins the set of tables that reference a member, so that adding one
 * is a conscious act: whoever adds a table that points at a member has to give it a {@code MemberDataEraser} (or a
 * line in {@code deleteMember}) and then add the table here, instead of finding out from a member who was deleted.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(TestcontainersConfiguration.class)
class MemberDeletionCoverageTest {

	/**
	 * Every table with a foreign key to member, and how deleting a member deals with it. customer_order is the one
	 * that is not deleted: an order is a financial record, so deleting the member detaches it (member_id becomes
	 * null) and keeps it.
	 */
	private static final Set<String> COVERED = Set.of(
			"check_in", "coach_note", "daily_mood", "exercise_record", "scheduled_message", "appointment_slot", "customer_order", "form_check", "measurement", "member_activity",
			"cardio_plan", "device_token", "plan_snapshot", "message_attachment", "member_intake", "member_notification", "member_questionnaire", "member_session",
			"meal_photo", "member_verification_code", "membership", "message", "monthly_record", "nutrition_plan",
			"progress_photo", "push_subscription", "reminder_log", "success_story", "training_plan",
			"weekly_nutrition", "workout_log");

	@Autowired
	private EntityManager entityManager;

	@SuppressWarnings("unchecked")
	@Test
	void shouldKnowEveryTableThatPointsAtAMember() {
		List<String> tables = entityManager.createNativeQuery(
				"select distinct conrelid::regclass::text from pg_constraint "
						+ "where contype = 'f' and confrelid = 'member'::regclass order by 1")
				.getResultList();

		assertThat(tables)
				.as("A table now references member(id) that member deletion does not know about. Give it a "
						+ "MemberDataEraser (or handle it in MemberService.deleteMember), then add it to COVERED.")
				.containsExactlyInAnyOrderElementsOf(COVERED);
	}
}
