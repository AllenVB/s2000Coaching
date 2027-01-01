package com.s2000coaching.service;

import com.s2000coaching.exception.ConflictException;
import com.s2000coaching.repository.MeasurementRepository;
import com.s2000coaching.repository.MonthlyRecordRepository;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * How often a member's body is checked: every two weeks, so at most {@link #MAX_PER_MONTH} days in a calendar month
 * (the 1st, the 15th and the 29th). A check is a day, not a form: the weight alone and the table of measures taken on
 * the same day are one check.
 */
@Component
public class BodyCheckLimit {

	public static final int MAX_PER_MONTH = 3;

	private final MeasurementRepository measurementRepository;
	private final MonthlyRecordRepository recordRepository;

	public BodyCheckLimit(MeasurementRepository measurementRepository, MonthlyRecordRepository recordRepository) {
		this.measurementRepository = measurementRepository;
		this.recordRepository = recordRepository;
	}

	/** Refuses a new day in a month that already has all its checks; a day that is one of them is always fine. */
	public void requireRoom(UUID memberId, LocalDate date) {
		YearMonth month = YearMonth.from(date);
		Set<LocalDate> days = new HashSet<>(
				measurementRepository.findDaysBetween(memberId, month.atDay(1), month.atEndOfMonth()));
		days.addAll(recordRepository.findDaysBetween(memberId, month.atDay(1), month.atEndOfMonth()));
		if (!days.contains(date) && days.size() >= MAX_PER_MONTH) {
			throw new ConflictException(MonthlyRecordService.label(month.toString()) + " için en fazla " + MAX_PER_MONTH
					+ " kontrol (kilo ya da ölçü girilen gün) olabilir; kontroller 2 haftada bir yapılır. Düzeltme gerekiyorsa koçuna yaz.");
		}
	}
}
