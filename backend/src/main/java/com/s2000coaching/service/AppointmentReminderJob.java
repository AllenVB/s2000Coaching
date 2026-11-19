package com.s2000coaching.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Every five minutes, the "görüşmen bir saat sonra" reminders that are due. Its own bean so the call is transactional. */
@Component
public class AppointmentReminderJob {

	private final AppointmentService appointmentService;

	public AppointmentReminderJob(AppointmentService appointmentService) {
		this.appointmentService = appointmentService;
	}

	@Scheduled(fixedDelayString = "${app.appointments.reminder-poll-ms:300000}", initialDelayString = "${app.appointments.reminder-initial-delay-ms:60000}")
	public void run() {
		appointmentService.remindDue();
	}
}
