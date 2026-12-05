import type { MuscleGroup, PlanExercise, TrainingPlan, WorkoutLog } from '@/types/training'

/** The muscles drawn on the body map. */
export const MUSCLES = [
  { value: 'chest', label: 'Göğüs' },
  { value: 'frontDelts', label: 'Ön omuz' },
  { value: 'sideDelts', label: 'Yan omuz' },
  { value: 'rearDelts', label: 'Arka omuz' },
  { value: 'trapezius', label: 'Trapez' },
  { value: 'lats', label: 'Kanat (lat)' },
  { value: 'upperBack', label: 'Orta sırt' },
  { value: 'lowerBack', label: 'Bel' },
  { value: 'biceps', label: 'Ön kol (biceps)' },
  { value: 'triceps', label: 'Arka kol (triceps)' },
  { value: 'forearm', label: 'Önkol' },
  { value: 'abs', label: 'Karın' },
  { value: 'obliques', label: 'Yan karın' },
  { value: 'glutes', label: 'Kalça' },
  { value: 'quadriceps', label: 'Ön bacak' },
  { value: 'hamstrings', label: 'Arka bacak' },
  { value: 'adductors', label: 'İç bacak' },
  { value: 'abductors', label: 'Dış kalça' },
  { value: 'calves', label: 'Baldır' },
] as const

export type Muscle = (typeof MUSCLES)[number]['value']
export type MuscleLoad = Partial<Record<Muscle, number>>
type Shares = Partial<Record<Muscle, number>>

export function muscleLabel(muscle: Muscle): string {
  return MUSCLES.find((entry) => entry.value === muscle)?.label ?? muscle
}

/** Lower case without Turkish letters or punctuation, so "Göğüs Presi" and "gogus presi" read the same. */
export function normalizeName(name: string): string {
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * What an exercise works, read from its name: 1 for the muscle that does the job, less for the ones that help. The
 * first rule that matches wins, so the narrow ones ("leg curl", "close grip bench") come before the broad ones ("curl",
 * "bench"). Names in Turkish and English, as coaches write them.
 */
const RULES: [RegExp, Shares][] = [
  [/\b(leg curl|lying curl|seated curl|hamstring curl|bacak bukme|nordic)\b/, { hamstrings: 1, calves: 0.25 }],
  [/\b(romanian|rdl|stiff|good morning)\b/, { hamstrings: 1, glutes: 0.7, lowerBack: 0.5 }],
  [/\b(deadlift|olu kaldirma)\b/, { glutes: 0.8, lowerBack: 0.8, hamstrings: 0.7, quadriceps: 0.4, trapezius: 0.4, lats: 0.3, forearm: 0.3 }],
  [/\b(hip thrust|glute bridge|kalca kopru|glute|kalca)\b/, { glutes: 1, hamstrings: 0.4 }],
  [/\b(abduct\w*|abduksiyon|outer thigh|dis bacak)\b/, { abductors: 1, glutes: 0.4 }],
  [/\b(adduct\w*|adduksiyon|inner thigh|ic bacak)\b/, { adductors: 1 }],
  [/\b(calf|calves|baldir|kalf)\b/, { calves: 1 }],
  [/\b(leg extension|bacak uzatma|quad extension)\b/, { quadriceps: 1 }],
  [/\b(squat|leg press|bacak pres\w*|lunge|hack|split|step up|bulgarian|goblet|pistol|sissy)\b/, { quadriceps: 1, glutes: 0.7, adductors: 0.3, hamstrings: 0.3 }],
  [/\b(close grip|kapali tutus|dar tutus)\b/, { triceps: 1, chest: 0.6, frontDelts: 0.3 }],
  [/\b(dip|dips)\b/, { triceps: 1, chest: 0.5, frontDelts: 0.3 }],
  [/\b(fly|flye|pec deck|crossover|cross over|kelebek)\b/, { chest: 1, frontDelts: 0.3 }],
  [/\b(bench|chest press|gogus|push up|pushup|sinav|incline press|decline press)\b/, { chest: 1, frontDelts: 0.5, triceps: 0.5 }],
  [/\b(pushdown|push down|tricep\w*|skull|french|kickback|overhead extension|arka kol)\b/, { triceps: 1 }],
  [/\b(wrist|bilek|forearm|farmer|grip)\b/, { forearm: 1 }],
  [/\b(hammer)\b/, { biceps: 1, forearm: 0.6 }],
  [/\b(curl|bicep\w*|preacher|pazu|on kol)\b/, { biceps: 1, forearm: 0.4 }],
  [/\b(rear delt|reverse fly|reverse pec|face pull|arka omuz)\b/, { rearDelts: 1, upperBack: 0.5, trapezius: 0.4 }],
  [/\b(lateral|yan acis|yana acis|yana kaldirma|side raise|yan omuz)\b/, { sideDelts: 1, frontDelts: 0.2, trapezius: 0.3 }],
  [/\b(shrug|silk|trapez)\b/, { trapezius: 1, forearm: 0.3 }],
  [/\b(upright row|dik kurek)\b/, { sideDelts: 0.8, trapezius: 0.7, frontDelts: 0.3 }],
  [/\b(overhead press|shoulder press|military|ohp|arnold|front raise|on raise|omuz)\b/, { frontDelts: 1, sideDelts: 0.5, triceps: 0.5, trapezius: 0.3 }],
  [/\b(pull up|pullup|chin up|chinup|barfiks|pulldown|pull down|lat|pullover)\b/, { lats: 1, biceps: 0.6, upperBack: 0.3, rearDelts: 0.2 }],
  [/\b(row|kurek|cekis|t bar|pendlay)\b/, { upperBack: 1, lats: 0.6, rearDelts: 0.5, biceps: 0.5, trapezius: 0.4 }],
  [/\b(back extension|hyperextension|hiperekstansiyon|bel)\b/, { lowerBack: 1, glutes: 0.4, hamstrings: 0.3 }],
  [/\b(russian twist|oblique|yan karin|woodchop|side plank|pallof)\b/, { obliques: 1, abs: 0.4 }],
  [/\b(plank|crunch|mekik|sit up|situp|leg raise|bacak kaldirma|abs|karin|rollout|hollow|v up)\b/, { abs: 1, obliques: 0.3 }],
  [/\b(clean|snatch|thruster|burpee|swing)\b/, { quadriceps: 0.6, glutes: 0.6, hamstrings: 0.4, trapezius: 0.5, frontDelts: 0.4, lowerBack: 0.4 }],
  [/\b(incline|decline)\b/, { chest: 1, frontDelts: 0.6, triceps: 0.4 }],
]

/** A bare "press" is whatever the coach filed it under; with no group, an overhead press is the likeliest. */
const PRESS = /\b(press|pres|presi)\b/
const OVERHEAD: Shares = { frontDelts: 1, sideDelts: 0.5, triceps: 0.5, trapezius: 0.3 }

/** When the name says nothing, the group the coach filed the exercise under. */
const BY_GROUP: Record<MuscleGroup, Shares> = {
  GOGUS: { chest: 1, frontDelts: 0.5, triceps: 0.5 },
  SIRT: { lats: 0.8, upperBack: 0.8, biceps: 0.5, rearDelts: 0.4, trapezius: 0.4 },
  OMUZ: { frontDelts: 1, sideDelts: 0.8, rearDelts: 0.5, trapezius: 0.3 },
  KOL: { biceps: 0.7, triceps: 0.7, forearm: 0.3 },
  BACAK: { quadriceps: 1, glutes: 0.7, hamstrings: 0.6, calves: 0.3 },
  KARIN: { abs: 1, obliques: 0.5 },
  KARDIYO: {},
  TUM_VUCUT: { quadriceps: 0.5, glutes: 0.5, chest: 0.4, lats: 0.4, frontDelts: 0.4, abs: 0.3 },
}

/** The muscles one set of this exercise works, with how much each one counts (1 = the main mover). */
export function musclesOf(name: string, group: MuscleGroup | null): Shares {
  const text = normalizeName(name)
  // Cardio stays off the map whatever its name ("bisiklet crunch" in a cardio slot is still cardio).
  if (group === 'KARDIYO') return {}
  for (const [pattern, shares] of RULES) {
    if (pattern.test(text)) return shares
  }
  if (group) return BY_GROUP[group]
  return PRESS.test(text) ? OVERHEAD : {}
}

function add(load: MuscleLoad, shares: Shares, sets: number) {
  for (const [muscle, share] of Object.entries(shares) as [Muscle, number][]) {
    load[muscle] = (load[muscle] ?? 0) + share * sets
  }
}

/** Working sets only: a warm-up set does not train the muscle in the sense the map shows. */
function workingSets(exercise: PlanExercise): number {
  const kinds = exercise.setTypes ?? []
  if (kinds.length === 0) return exercise.setCount
  return kinds.filter((kind) => kind !== 'ISINMA').length
}

/** What a week of the plan asks of each muscle, every day of it done once. */
export function plannedLoad(plan: TrainingPlan | null | undefined): MuscleLoad {
  const load: MuscleLoad = {}
  for (const day of plan?.days ?? []) {
    for (const exercise of day.exercises) {
      add(load, musclesOf(exercise.exercise.name, exercise.exercise.muscleGroup), workingSets(exercise))
    }
  }
  return load
}

/** Every plan exercise by id, so a logged set finds its exercise's group and set kinds. */
export function planExercisesById(plans: (TrainingPlan | null | undefined)[]): Map<string, PlanExercise> {
  const byId = new Map<string, PlanExercise>()
  for (const plan of plans) {
    for (const day of plan?.days ?? []) {
      for (const exercise of day.exercises) byId.set(exercise.id, exercise)
    }
  }
  return byId
}

/**
 * What the logged sets between `from` and `to` (inclusive, ISO dates) worked. A set of a plan that is no longer at
 * hand is placed by its exercise's name alone; a set logged as a warm-up in the plan does not count.
 */
export function loggedLoad(logs: WorkoutLog[], byId: Map<string, PlanExercise>, from: string, to: string): MuscleLoad {
  const load: MuscleLoad = {}
  for (const log of logs) {
    if (log.performedOn < from || log.performedOn > to) continue
    for (const set of log.sets) {
      const exercise = byId.get(set.planExerciseId)
      if (exercise?.setTypes?.[set.setNumber - 1] === 'ISINMA') continue
      add(load, musclesOf(exercise?.exercise.name ?? set.exerciseName, exercise?.exercise.muscleGroup ?? null), 1)
    }
  }
  return load
}

/** 0 for a muscle that was not worked, then 1 (least) to 5 (most), against the hardest-worked muscle. */
export function heatLevel(value: number | undefined, max: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (!value || value <= 0 || max <= 0) return 0
  const ratio = value / max
  if (ratio < 0.2) return 1
  if (ratio < 0.4) return 2
  if (ratio < 0.6) return 3
  if (ratio < 0.8) return 4
  return 5
}

/**
 * Green (least) through olive, yellow and orange to red (most), softened so a screenful of them is easy to look at:
 * no neon, close in brightness, so the step between two neighbours reads as warmer rather than louder.
 */
export const HEAT_COLORS = ['#5aa877', '#9fb865', '#d9b85a', '#e08a4f', '#cf5a4c'] as const

/** The muscles worked, hardest first, with their set count rounded to a half. */
export function rankedMuscles(load: MuscleLoad): { muscle: Muscle; sets: number }[] {
  return (Object.entries(load) as [Muscle, number][])
    .filter(([, value]) => value > 0)
    .map(([muscle, value]) => ({ muscle, sets: Math.round(value * 2) / 2 }))
    .sort((a, b) => b.sets - a.sets || muscleLabel(a.muscle).localeCompare(muscleLabel(b.muscle), 'tr'))
}
