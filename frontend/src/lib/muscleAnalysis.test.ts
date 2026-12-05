import { describe, expect, it } from 'vitest'

import { analyseMuscles } from '@/lib/muscleAnalysis'
import { planExercisesById } from '@/lib/muscleMap'
import type { Exercise, MuscleGroup, PlanExercise, TrainingPlan, WorkoutLog } from '@/types/training'

function exercise(id: string, name: string, group: MuscleGroup | null): PlanExercise {
  const catalogue: Exercise = { id: 'x' + id, name, muscleGroup: group, videoUrl: null, video: null, note: null, hasImage: false, imageUpdatedAt: null }
  return { id, exercise: catalogue, displayOrder: 0, setCount: 3, reps: '10' } as PlanExercise
}

const bench = exercise('bench', 'Bench Press', 'GOGUS')
const row = exercise('row', 'Barbell Row', 'SIRT')
const squat = exercise('squat', 'Squat', 'BACAK')
const plan: TrainingPlan = { id: 'p', name: 'P', note: null, template: false, active: true, updatedAt: '2026-12-01', days: [{ id: 'd', dayOrder: 1, name: 'G', note: null, lastPerformedOn: null, exercises: [bench, row, squat] }] }
const byId = planExercisesById([plan])

function log(performedOn: string, id: string, name: string, sets: number): WorkoutLog {
  return {
    id: performedOn + id,
    dayId: 'd',
    dayName: 'G',
    performedOn,
    note: null,
    sets: Array.from({ length: sets }, (_, index) => ({ planExerciseId: id, exerciseName: name, setNumber: index + 1, reps: 10, weightKg: 50, rpe: null })),
  }
}

const TODAY = '2026-12-05'

describe('the muscle analysis', () => {
  it('has nothing to read when no set was logged', () => {
    const analysis = analyseMuscles([], byId, TODAY)
    expect(analysis.hasData).toBe(false)
    expect(analysis.findings).toEqual([])
  })

  it('rates a muscle against its weekly range', () => {
    const analysis = analyseMuscles([log('2026-12-04', 'bench', 'Bench Press', 12), log('2026-12-02', 'bench', 'Bench Press', 12)], byId, TODAY)
    const chest = analysis.rows.find((entry) => entry.muscle === 'chest')!
    expect(chest.sets).toBe(24)
    expect(chest.status).toBe('high')
    expect(chest.days).toBe(2)
    expect(analysis.rows.find((entry) => entry.muscle === 'lats')!.status).toBe('none')
  })

  it('calls too few sets low and says how many are wanted', () => {
    const analysis = analyseMuscles([log('2026-12-04', 'row', 'Barbell Row', 4)], byId, TODAY)
    expect(analysis.rows.find((entry) => entry.muscle === 'upperBack')!.status).toBe('low')
    expect(analysis.findings.some((finding) => finding.text.includes(' az: ') && finding.text.includes('set önerilir'))).toBe(true)
  })

  it('counts the week before and when a muscle was last worked', () => {
    const analysis = analyseMuscles([log('2026-11-28', 'squat', 'Squat', 6), log('2026-12-03', 'squat', 'Squat', 3)], byId, TODAY)
    const quads = analysis.rows.find((entry) => entry.muscle === 'quadriceps')!
    expect(quads.sets).toBe(3)
    expect(quads.previous).toBe(6)
    expect(quads.lastDaysAgo).toBe(2)
    expect(analysis.rows.find((entry) => entry.muscle === 'calves')!.lastDaysAgo).toBeNull()
  })

  it('warns when pushing far outweighs pulling, and calls an even split balanced', () => {
    const push = analyseMuscles([log('2026-12-04', 'bench', 'Bench Press', 12)], byId, TODAY)
    expect(push.balances.find((entry) => entry.key === 'itis-cekis')!.verdict).toBe('b-low')
    const even = analyseMuscles([log('2026-12-04', 'bench', 'Bench Press', 6), log('2026-12-04', 'row', 'Barbell Row', 4)], byId, TODAY)
    expect(even.balances.find((entry) => entry.key === 'itis-cekis')!.verdict).toBe('balanced')
  })

  it('flags a muscle trained on one day only, and a sudden jump', () => {
    const analysis = analyseMuscles(
      [log('2026-12-04', 'bench', 'Bench Press', 12), log('2026-11-27', 'bench', 'Bench Press', 4)],
      byId,
      TODAY,
    )
    expect(analysis.findings.some((finding) => finding.text.includes('tek günde'))).toBe(true)
    expect(analysis.findings.some((finding) => finding.text.includes('bir anda arttı'))).toBe(true)
  })

  it('counts training days', () => {
    const analysis = analyseMuscles([log('2026-12-04', 'bench', 'Bench Press', 3), log('2026-12-02', 'row', 'Barbell Row', 3), log('2026-11-01', 'squat', 'Squat', 3)], byId, TODAY)
    expect(analysis.trainingDays).toBe(2)
  })
})
