import { describe, expect, it } from 'vitest'

import { draftReply, summariseWeek, type WeekInput } from './weekSummary'

const base: WeekInput = {
  weekStart: '2026-11-09',
  workoutDates: ['2026-11-08', '2026-11-09', '2026-11-11', '2026-11-11', '2026-11-15', '2026-11-16'],
  plannedPerWeek: 4,
  measurements: [
    { measuredOn: '2026-11-02', weightKg: 80, waistCm: 90 },
    { measuredOn: '2026-11-10', weightKg: 79.6, waistCm: 89 },
    { measuredOn: '2026-11-14', weightKg: 79.4, waistCm: 88.5 },
    { measuredOn: '2026-11-17', weightKg: 79, waistCm: 88 },
  ],
  intake: [
    { consumedOn: '2026-11-09', calories: 1200 },
    { consumedOn: '2026-11-09', calories: 1000 },
    { consumedOn: '2026-11-12', calories: 2000 },
    { consumedOn: '2026-11-20', calories: 9999 },
  ],
  activity: [
    { performedOn: '2026-11-10', steps: 8000, cardioMinutes: 20 },
    { performedOn: '2026-11-12', steps: 10000, cardioMinutes: null },
    { performedOn: '2026-11-13', steps: null, cardioMinutes: 30 },
  ],
}

describe('summariseWeek', () => {
  it('counts the week Monday to Sunday and compares with the last weight before it', () => {
    const summary = summariseWeek(base)
    expect(summary.workouts).toBe(3)
    expect(summary.weightKg).toBe(79.4)
    expect(summary.weightChangeKg).toBe(-0.6)
    expect(summary.waistChangeCm).toBe(-1.5)
    expect(summary.foodDays).toBe(2)
    expect(summary.averageCalories).toBe(2100)
    expect(summary.averageSteps).toBe(9000)
    expect(summary.cardioMinutes).toBe(50)
  })

  it('leaves out what was not recorded that week', () => {
    const summary = summariseWeek({ ...base, weekStart: '2026-10-05', measurements: base.measurements })
    expect(summary.workouts).toBe(0)
    expect(summary.weightKg).toBeNull()
    expect(summary.weightChangeKg).toBeNull()
    expect(summary.averageCalories).toBeNull()
    expect(summary.averageSteps).toBeNull()
  })
})

describe('draftReply', () => {
  it('writes the week in the coach voice', () => {
    expect(draftReply(summariseWeek(base))).toBe(
      'Bu hafta 3/4 antrenman yaptın. Kilon 0,6 kg düştü (79,4 kg). Bel 1,5 cm inceldi. 2 gün beslenme kaydı var, ortalama 2.100 kcal. Günlük ortalama 9.000 adım.',
    )
  })

  it('says so when nothing was logged', () => {
    expect(draftReply(summariseWeek({ ...base, weekStart: '2026-10-05', plannedPerWeek: null }))).toBe(
      'Bu hafta antrenman kaydın yok. Bu hafta tartı ölçümü girmedin.',
    )
  })
})
