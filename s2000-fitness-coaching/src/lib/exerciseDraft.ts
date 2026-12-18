import { clustersToSend, defaultDrop, draftOfCluster } from '@/shared/setSystemDrafts'
import { MAX_SETS, type PlanExercise, type SetCluster, type SetDrop, type SetType, type UpsertPlanExerciseInput } from '@/types/training'

/**
 * The exercise form's state and its checks, as the website's ExerciseForm has them: one rep target per set, each set
 * with its kind, a drop set with how it drops, and the clusters kept as they are (made and changed on the website).
 */
export interface SetDraft {
  reps: string
  type: SetType
  drop: SetDrop | null
}

export interface ExerciseDraft {
  name: string
  sets: SetDraft[]
  clusters: SetCluster[]
  superset: boolean
  weight: string
  rest: string
  note: string
}

export function draftOf(planExercise?: PlanExercise): ExerciseDraft {
  if (!planExercise) return { name: '', sets: [{ reps: '', type: 'NORMAL', drop: null }], clusters: [], superset: false, weight: '', rest: '', note: '' }
  const perSet = planExercise.setReps ?? []
  // One written the older way (a count and one free-text reps) shows that text in each of its sets.
  const reps = perSet.length > 0 ? perSet : Array.from({ length: Math.max(1, planExercise.setCount) }, () => planExercise.reps)
  return {
    name: planExercise.exercise.name,
    sets: reps.map((rep, index) => ({ reps: rep, type: planExercise.setTypes?.[index] ?? 'NORMAL', drop: planExercise.drops?.[index] ?? null })),
    clusters: planExercise.clusters ?? [],
    superset: planExercise.supersetWithNext ?? false,
    weight: planExercise.targetWeightKg != null ? String(planExercise.targetWeightKg) : '',
    rest: planExercise.restSeconds != null ? String(planExercise.restSeconds) : '',
    note: planExercise.note ?? '',
  }
}

export function addSet(draft: ExerciseDraft): ExerciseDraft {
  if (draft.sets.length >= MAX_SETS) return draft
  const last = draft.sets[draft.sets.length - 1]
  // A new set starts with the reps of the one before it, which is what the coach usually wants.
  return { ...draft, sets: [...draft.sets, { reps: last?.reps ?? '', type: 'NORMAL', drop: null }] }
}

/** Takes a set out; a cluster that reached it goes too, and the ones after it move up. */
export function removeSet(draft: ExerciseDraft, index: number): ExerciseDraft {
  const number = index + 1
  return {
    ...draft,
    sets: draft.sets.filter((_set, at) => at !== index),
    clusters: draft.clusters
      .filter((cluster) => cluster.toSet < number || cluster.fromSet > number)
      .map((cluster) => (cluster.fromSet > number ? { ...cluster, fromSet: cluster.fromSet - 1, toSet: cluster.toSet - 1 } : cluster)),
  }
}

/** Choosing "drop set" starts its drops from the set's own reps; another kind drops them. */
export function setTypeAt(draft: ExerciseDraft, index: number, type: SetType): ExerciseDraft {
  return {
    ...draft,
    sets: draft.sets.map((set, at) => (at !== index ? set : { ...set, type, drop: type === 'DROP' ? (set.drop ?? defaultDrop(set.reps)) : null })),
  }
}

export function changeSet(draft: ExerciseDraft, index: number, change: Partial<SetDraft>): ExerciseDraft {
  return { ...draft, sets: draft.sets.map((set, at) => (at === index ? { ...set, ...change } : set)) }
}

/** What to send, or the first thing wrong in words. The same name keeps the catalogue entry (and its video) by id. */
export function inputOf(draft: ExerciseDraft, planExercise?: PlanExercise): { input: UpsertPlanExerciseInput } | { error: string } {
  const name = draft.name.trim()
  if (name === '') return { error: 'Egzersiz adını yaz.' }
  const reps = draft.sets.map((set) => set.reps.trim())
  const last = reps.reduce((found, rep, index) => (rep !== '' ? index : found), -1)
  if (last < 0) return { error: 'En az 1.set için tekrar yaz.' }
  const gap = reps.slice(0, last).findIndex((rep) => rep === '')
  if (gap >= 0) return { error: `${gap + 1}.set boş ama sonraki setler dolu; boş seti sil ya da doldur.` }
  const weight = draft.weight.trim() === '' ? null : Number(draft.weight.replace(',', '.'))
  const rest = draft.rest.trim() === '' ? null : Number(draft.rest)
  if ((weight !== null && !(weight >= 0)) || (rest !== null && !(rest >= 0))) {
    return { error: 'Hedef kg ve dinlenme saniyesi 0 ya da daha büyük bir sayı olmalı.' }
  }
  const kept = draft.sets.slice(0, last + 1)
  const missingDrop = kept.findIndex((set) => set.type === 'DROP' && (!set.drop || set.drop.reps.trim() === ''))
  if (missingDrop >= 0) return { error: `${missingDrop + 1}.set drop set: düşüş tekrarını yaz.` }
  const clusters = clustersToSend(draft.clusters.map(draftOfCluster), last + 1)
  if ('error' in clusters) return { error: clusters.error }
  return {
    input: {
      ...(planExercise && name === planExercise.exercise.name ? { exerciseId: planExercise.exercise.id } : { exerciseName: name }),
      setReps: reps.slice(0, last + 1),
      setTypes: kept.map((set) => set.type),
      drops: kept.map((set) => (set.type === 'DROP' && set.drop ? { ...set.drop, reps: set.drop.reps.trim() } : null)),
      clusters: clusters.clusters,
      supersetWithNext: draft.superset,
      targetWeightKg: weight,
      restSeconds: rest,
      note: draft.note.trim() || null,
    },
  }
}
