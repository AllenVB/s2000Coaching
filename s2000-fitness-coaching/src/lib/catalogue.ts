import { fold } from '@/lib/text'
import { MUSCLE_GROUPS, type MuscleGroup } from '@/types/training'

/** An exercise as the open catalogue gives it (GET /api/public/exercises): no notes, videos or images. */
export interface CatalogueExercise {
  id: string
  name: string
  muscleGroup: MuscleGroup | null
}

/** The exercises matching the search ("bench" finds "Bench Press", "gogus" finds Göğüs) and the chosen group. */
export function filterCatalogue(list: CatalogueExercise[], search: string, group: MuscleGroup | null): CatalogueExercise[] {
  const needle = fold(search.trim())
  return list.filter((exercise) => {
    if (group && exercise.muscleGroup !== group) return false
    if (!needle) return true
    const label = MUSCLE_GROUPS.find((entry) => entry.value === exercise.muscleGroup)?.label ?? ''
    return fold(`${exercise.name} ${label}`).includes(needle)
  })
}

/** The groups that have at least one exercise, in the catalogue's usual order. */
export function groupsIn(list: CatalogueExercise[]): MuscleGroup[] {
  const present = new Set(list.map((exercise) => exercise.muscleGroup))
  return MUSCLE_GROUPS.map((entry) => entry.value).filter((value) => present.has(value))
}

/** "3 × 10" style reps for one exercise: the same target for every set, as the plan stores it per set. */
export function setRepsOf(sets: number, reps: string): string[] {
  const count = Math.min(Math.max(Math.round(sets), 1), 10)
  return Array.from({ length: count }, () => reps.trim() || '10')
}
