export const MUSCLE_GROUPS = [
  { value: 'GOGUS', label: 'Göğüs' },
  { value: 'SIRT', label: 'Sırt' },
  { value: 'OMUZ', label: 'Omuz' },
  { value: 'KOL', label: 'Kol' },
  { value: 'BACAK', label: 'Bacak' },
  { value: 'KARIN', label: 'Karın' },
  { value: 'KARDIYO', label: 'Kardiyo' },
  { value: 'TUM_VUCUT', label: 'Tüm Vücut' },
] as const

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]['value']

/** Empty for an exercise the coach only typed into a plan, which has no group. */
export function muscleGroupLabel(group: MuscleGroup | null): string {
  return group === null ? '' : (MUSCLE_GROUPS.find((entry) => entry.value === group)?.label ?? group)
}

export interface Exercise {
  id: string
  name: string
  muscleGroup: MuscleGroup | null
  /** The address as stored; for an old entry that is not YouTube it is all there is. */
  videoUrl: string | null
  /** What the player is built from; null when there is no YouTube video. */
  video: ExerciseVideo | null
  note: string | null
  /** A demonstration image the coach uploaded; shown to the member at the start of the exercise. */
  hasImage: boolean
  /** When the image was last replaced; part of its address so a browser never shows an old one. */
  imageUpdatedAt: string | null
}

export interface ExerciseVideo {
  id: string
  startSeconds: number
}

export interface UpsertExerciseInput {
  name: string
  muscleGroup: MuscleGroup | null
  videoUrl?: string | null
  note?: string | null
}

export interface SetLog {
  planExerciseId: string
  /** The exercise's name, sent with the set so a screen can name it without the plan at hand. */
  exerciseName: string
  setNumber: number
  reps: number
  weightKg: number | null
  rpe: number | null
}

export interface PlanExercise {
  id: string
  exercise: Exercise
  displayOrder: number
  setCount: number
  /** Free text: "8-10", "AMRAP", "30-25-20" — the per-set targets joined when there are some. */
  reps: string
  /**
   * The rep target of each set as the coach wrote them; empty for an exercise written with
   * one free-text reps. A plan cached on a phone before this existed has no such field at all.
   */
  setReps?: string[]
  /** The kind of each set, as long as {@link setReps}. Absent from plans cached before set kinds existed. */
  setTypes?: SetType[]
  targetWeightKg: number | null
  restSeconds: number | null
  note: string | null
  /** What the member recorded last time; empty on the coach side. */
  lastPerformed: SetLog[]
  /** Top weight of each of the member's sessions of this exercise, oldest first; at most ten. */
  weightHistory?: WeightEntry[]
}

export interface WeightEntry {
  /** Counts the member's sessions of this exercise from 1, and keeps counting past ten. */
  sessionNumber: number
  performedOn: string
  /** Null when the sets were recorded without a weight. */
  topWeightKg: number | null
}

/** Most sets one exercise can have; the server enforces the same number. */
export const MAX_SETS = 10

/** A programme has between one and seven training days. */
export const MAX_DAYS = 7

export interface PlanDay {
  id: string
  dayOrder: number
  name: string
  note: string | null
  lastPerformedOn: string | null
  exercises: PlanExercise[]
}

export interface TrainingPlan {
  id: string
  name: string
  note: string | null
  template: boolean
  active: boolean
  updatedAt: string
  days: PlanDay[]
}

export interface UpsertPlanInput {
  name: string
  note?: string | null
}

export interface UpsertPlanExerciseInput {
  /** Either an exercise already in the catalogue … */
  exerciseId?: string
  /** … or its name as the coach typed it (found or created in the catalogue). */
  exerciseName?: string
  /** The rep target of each set, up to ten; blank cells after the last filled one are fine, gaps are not. */
  setReps: string[]
  /** The kind of each set, in the same order; a missing one is a working set. */
  setTypes?: SetType[]
  setCount?: number
  reps?: string
  targetWeightKg?: number | null
  restSeconds?: number | null
  note?: string | null
}

export interface WorkoutLog {
  id: string
  dayId: string
  dayName: string
  performedOn: string
  note: string | null
  sets: SetLog[]
  /** The coach's reaction (an emoji) and one-line comment on this workout; null when the coach has not answered. */
  coachReaction?: string | null
  coachComment?: string | null
  coachReactedAt?: string | null
}

/** The reactions a coach can leave on a workout; the server accepts these only. */
export const WORKOUT_REACTIONS = ['👍', '🔥', '💪', '👏', '🎯'] as const

export interface SaveWorkoutLogInput {
  dayId: string
  performedOn: string
  note?: string | null
  sets: {
    planExerciseId: string
    setNumber: number
    reps: number
    weightKg?: number | null
    /** Perceived effort 1–10; left out when the member did not say. */
    rpe?: number | null
  }[]
}

/** Mirrors the backend's training statistics; every suggestion carries its own reasoning. */
export interface TrainingStats {
  exercises: ExerciseStats[]
  weeklyVolume: WeekVolume[]
}

export interface ExerciseStats {
  exerciseId: string
  name: string
  sessions: number
  lastSessionOn: string
  lastTopWeightKg: number | null
  /** Null when no set qualified: no weight logged, or only sets above 12 reps. */
  best: { estimatedOneRepMaxKg: number; weightKg: number; reps: number; on: string } | null
  newRecordInLastSession: boolean
  suggestion: { kind: 'INCREASE' | 'HOLD' | 'INSUFFICIENT'; nextWeightKg: number | null; text: string }
  /** The best estimated 1RM of each session with a usable set, oldest first. */
  progress: { on: string; estimatedOneRepMaxKg: number }[]
}

export interface WeekVolume {
  weekStart: string
  sets: number
  volumeKg: number
}

/** What a set is for: a working set, or one of the kinds the coach marks. */
export type SetType = 'NORMAL' | 'ISINMA' | 'HISSETME' | 'TUKENIS' | 'BACKOFF'

/** Each kind with its name, the word shown beside a set, and what the member is told to do in it. */
export const SET_TYPES: { value: SetType; label: string; short: string; description: string }[] = [
  {
    value: 'NORMAL',
    label: 'Çalışma seti',
    short: '',
    description:
      'Programın asıl seti. Yazılan tekrar aralığında, formu bozmadan ve 1-2 tekrar yedekte kalacak şekilde çalış.',
  },
  {
    value: 'ISINMA',
    label: 'Isınma seti',
    short: 'ısınma',
    description:
      'Çalışma ağırlığının yaklaşık %40-60’ı ile kası ve eklemleri harekete hazırla. Yorulmadan, kontrollü ve akıcı yap.',
  },
  {
    value: 'HISSETME',
    label: 'Kası hissetme seti',
    short: 'hissetme',
    description:
      'Hafif-orta ağırlıkla, yavaş tempoda yap ve çalışan kası her tekrarda kasılırken hissetmeye odaklan. Tükenişe gitme.',
  },
  {
    value: 'TUKENIS',
    label: 'Tükeniş seti',
    short: 'tükeniş',
    description:
      'Formu bozmadan, bir tekrar daha yapamayacağın noktaya kadar devam et. Bu sette tüm eforunu ver.',
  },
  {
    value: 'BACKOFF',
    label: 'Backoff set',
    short: 'backoff',
    description:
      'Ağırlığı yaklaşık %30 oranında azaltarak hareket formunu tam yapacak şekilde tüm eforunu ver.',
  },
]

/** "ısınma", "tükeniş"…; empty for a working set (or an unknown value from a newer server). */
export function setTypeShort(type: string | undefined): string {
  return SET_TYPES.find((entry) => entry.value === type)?.short ?? ''
}

/** What the member is told to do in a set of this kind; a working set's when the kind is unknown. */
export function setTypeDescription(type: string | undefined): string {
  return (SET_TYPES.find((entry) => entry.value === type) ?? SET_TYPES[0]).description
}

/** "4 × 8-10 · 80 kg · 90 sn" — how a line of a programme is read. */
export function prescriptionOf(exercise: PlanExercise): string {
  const perSet = exercise.setReps ?? []
  const kinds = exercise.setTypes ?? []
  let sets: string
  if (perSet.length > 0 && kinds.some((kind) => kind && kind !== 'NORMAL')) {
    // "15 (ısınma) / 8 / 8 / 6 (tükeniş)"
    sets = perSet.map((rep, index) => (setTypeShort(kinds[index]) ? `${rep} (${setTypeShort(kinds[index])})` : rep)).join(' / ')
  } else if (perSet.length > 0) {
    sets = perSet.every((rep) => rep === perSet[0]) ? `${perSet.length} × ${perSet[0]}` : perSet.join(' / ')
  } else {
    sets = `${exercise.setCount} × ${exercise.reps}`
  }
  const parts = [sets]
  if (exercise.targetWeightKg != null) parts.push(`${String(exercise.targetWeightKg).replace('.', ',')} kg`)
  if (exercise.restSeconds != null) parts.push(`${exercise.restSeconds} sn`)
  return parts.join(' · ')
}
