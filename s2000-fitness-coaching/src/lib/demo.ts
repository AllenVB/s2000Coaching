import type { MuscleGroup, PlanDay, PlanExercise, SetType, TrainingPlan } from '@/types/training'

/**
 * A sample programme for visitors: what a member's plan looks like in the app, before they have an account. It is
 * not anyone's plan and it is not advice; the home page says the coach writes each member's own.
 */
function exercise(
  id: string,
  name: string,
  muscleGroup: MuscleGroup,
  order: number,
  setReps: string[],
  restSeconds: number,
  setTypes?: SetType[],
): PlanExercise {
  return {
    id: `demo-${id}`,
    exercise: { id: `demo-exercise-${id}`, name, muscleGroup, videoUrl: null, video: null, note: null, hasImage: false, imageUpdatedAt: null },
    displayOrder: order,
    setCount: setReps.length,
    reps: setReps.join('-'),
    setReps,
    setTypes: setTypes ?? setReps.map(() => 'NORMAL' as const),
    targetWeightKg: null,
    restSeconds,
    note: null,
    lastPerformed: [],
  }
}

function day(id: string, order: number, name: string, note: string | null, exercises: PlanExercise[]): PlanDay {
  return { id: `demo-day-${id}`, dayOrder: order, name, note, lastPerformedOn: null, exercises }
}

export const DEMO_PLAN: TrainingPlan = {
  id: 'demo-plan',
  name: 'Örnek Program · İt / Çek / Bacak',
  note: 'Bu bir örnektir. Koçun, hedefine ve geçmişine göre sana özel programını hazırlar.',
  template: false,
  active: true,
  updatedAt: '2026-01-01T00:00:00Z',
  days: [
    day('push', 1, 'İtiş (Göğüs, Omuz, Arka Kol)', 'Isınma setlerini atlamadan başla.', [
      exercise('bench', 'Bench Press', 'GOGUS', 1, ['12', '8', '8', '8'], 120, ['ISINMA', 'NORMAL', 'NORMAL', 'NORMAL']),
      exercise('incline', 'Incline Dumbbell Press', 'GOGUS', 2, ['10', '10', '10'], 90),
      exercise('ohp', 'Overhead Press', 'OMUZ', 3, ['8', '8', '8'], 90),
      exercise('lateral', 'Lateral Raise', 'OMUZ', 4, ['15', '15', '15'], 60),
      exercise('pushdown', 'Triceps Pushdown', 'KOL', 5, ['12', '12', '12'], 60),
    ]),
    day('pull', 2, 'Çekiş (Sırt, Ön Kol)', null, [
      exercise('row', 'Barbell Row', 'SIRT', 1, ['10', '8', '8', '8'], 120, ['ISINMA', 'NORMAL', 'NORMAL', 'NORMAL']),
      exercise('pulldown', 'Lat Pulldown', 'SIRT', 2, ['10', '10', '10'], 90),
      exercise('cable-row', 'Seated Cable Row', 'SIRT', 3, ['12', '12', '12'], 90),
      exercise('curl', 'Barbell Curl', 'KOL', 4, ['10', '10', '10'], 60),
    ]),
    day('legs', 3, 'Bacak ve Karın', null, [
      exercise('squat', 'Squat', 'BACAK', 1, ['10', '6', '6', '6'], 150, ['ISINMA', 'NORMAL', 'NORMAL', 'NORMAL']),
      exercise('rdl', 'Romanian Deadlift', 'BACAK', 2, ['10', '10', '10'], 120),
      exercise('leg-press', 'Leg Press', 'BACAK', 3, ['12', '12', '12'], 90),
      exercise('calf', 'Calf Raise', 'BACAK', 4, ['15', '15', '15'], 60),
      exercise('plank', 'Plank', 'KARIN', 5, ['45 sn', '45 sn', '45 sn'], 60),
    ]),
  ],
}

/** The demo plan's days have ids starting with this, so the day screen knows to read the demo and not the API. */
export function isDemoDay(dayId: string | undefined): boolean {
  return Boolean(dayId?.startsWith('demo-day-'))
}
