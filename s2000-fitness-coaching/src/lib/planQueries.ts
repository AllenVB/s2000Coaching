import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'

import { useApi } from '@/lib/auth'
import { useCoachQuery } from '@/lib/coachQueries'
import { imagePart, type PickedImage } from '@/lib/images'
import type { CardioPlan, CardioSession } from '@/types/cardio'
import type { NutritionPlan, UpsertMealInput, UpsertMealItemInput, UpsertNutritionPlanInput } from '@/types/nutrition'
import type { Exercise, MuscleGroup, TrainingPlan, UpsertPlanExerciseInput } from '@/types/training'

/**
 * The coach's plan work (website: trainingApi, nutritionApi, cardioApi): the template libraries, a student's plans,
 * and the editors' changes. Every change answers with the whole plan, which replaces the cached one.
 */

export type PlanKind = 'training' | 'nutrition' | 'cardio'
export type AnyPlan = TrainingPlan | NutritionPlan | CardioPlan

const BASE: Record<PlanKind, { templates: string; member: (id: string) => string; plan: (id: string) => string; memberKey: string }> = {
  training: {
    templates: '/api/admin/training-plan-templates',
    member: (id) => `/api/admin/members/${id}/training-plans`,
    plan: (id) => `/api/admin/training-plans/${id}`,
    memberKey: 'training-plans',
  },
  nutrition: {
    templates: '/api/admin/nutrition-plan-templates',
    member: (id) => `/api/admin/members/${id}/nutrition-plans`,
    plan: (id) => `/api/admin/nutrition-plans/${id}`,
    memberKey: 'nutrition-plans',
  },
  cardio: {
    templates: '/api/admin/cardio-plan-templates',
    member: (id) => `/api/admin/members/${id}/cardio-plans`,
    plan: (id) => `/api/admin/cardio-plans/${id}`,
    memberKey: 'cardio-plans',
  },
}

/** The cache key of a list: the kind's templates, or one student's plans of that kind (as the student file reads them). */
export function plansKey(kind: PlanKind, memberId?: string): readonly unknown[] {
  return memberId ? ['coach', 'member', memberId, BASE[kind].memberKey] : ['coach', 'templates', kind]
}

export function usePlans<T extends AnyPlan>(kind: PlanKind, memberId?: string) {
  const key = plansKey(kind, memberId).slice(1)
  return useCoachQuery<T[]>(key, memberId ? BASE[kind].member(memberId) : BASE[kind].templates, [])
}

/** After a change: every list of that kind, templates and students' alike, and the panel. */
function refreshPlans(queryClient: QueryClient, kind: PlanKind) {
  void queryClient.invalidateQueries({ queryKey: ['coach', 'templates', kind] })
  void queryClient.invalidateQueries({
    predicate: (query) => query.queryKey[0] === 'coach' && query.queryKey[1] === 'member' && query.queryKey[3] === BASE[kind].memberKey,
  })
}

/** Puts a saved plan into every cached list that holds it, so the editor shows it at once. */
function putPlan(queryClient: QueryClient, saved: AnyPlan) {
  queryClient.setQueriesData<AnyPlan[]>({ queryKey: ['coach'] }, (old) =>
    Array.isArray(old) && old.some((plan) => (plan as { id?: unknown }).id === saved.id) ? old.map((plan) => (plan.id === saved.id ? saved : plan)) : old,
  )
}

/** "sablon:<id>" starts from that template; "bos" from nothing; "standart" (nutrition) from the usual layout. */
export type PlanStart = string

function createPath(kind: PlanKind, start: PlanStart, memberId?: string): string {
  const template = start.startsWith('sablon:') ? start.slice('sablon:'.length) : null
  const base = memberId ? BASE[kind].member(memberId) : BASE[kind].templates
  if (template && memberId) return `${base}?templateId=${encodeURIComponent(template)}`
  // A blank nutrition plan has no meals; a training plan without a template gets its empty days from the server.
  if (kind === 'nutrition' && start === 'bos') return `${base}?blank=true`
  return base
}

export function usePlanActions(kind: PlanKind, memberId?: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  const refresh = () => refreshPlans(queryClient, kind)
  const create = useMutation({
    mutationFn: ({ name, start }: { name: string; start: PlanStart }) =>
      request<AnyPlan>(createPath(kind, start, memberId), { method: 'POST', body: { name } }),
    onSuccess: refresh,
  })
  const rename = useMutation({
    mutationFn: ({ plan, name }: { plan: AnyPlan; name: string }) => request<AnyPlan>(BASE[kind].plan(plan.id), { method: 'PUT', body: renameBody(kind, plan, name) }),
    onSuccess: (saved) => {
      if (saved) putPlan(queryClient, saved)
      refresh()
    },
  })
  const activate = useMutation({
    mutationFn: (plan: AnyPlan) => request<AnyPlan>(`${BASE[kind].plan(plan.id)}/activation`, { method: 'POST' }),
    onSuccess: refresh,
  })
  const remove = useMutation({
    mutationFn: (plan: AnyPlan) => request<void>(BASE[kind].plan(plan.id), { method: 'DELETE' }),
    onSuccess: refresh,
  })
  const assign = useMutation({
    mutationFn: ({ plan, memberIds }: { plan: AnyPlan; memberIds: string[] }) =>
      request<{ assigned: number }>(`${BASE[kind].plan(plan.id)}/assignments`, { method: 'POST', body: { memberIds } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['coach'] }),
  })
  return { create, rename, activate, remove, assign }
}

/** A rename sends the rest of the plan's own fields back unchanged, as the website does. */
export function renameBody(kind: PlanKind, plan: AnyPlan, name: string): object {
  if (kind === 'nutrition') {
    const nutrition = plan as NutritionPlan
    return { ...nutritionFields(nutrition), name }
  }
  if (kind === 'cardio') {
    const cardio = plan as CardioPlan
    return { name, note: cardio.note, sessions: cardio.sessions }
  }
  return { name, note: plan.note }
}

export function nutritionFields(plan: NutritionPlan): UpsertNutritionPlanInput {
  return {
    name: plan.name,
    note: plan.note,
    targetCalories: plan.targetCalories,
    targetProteinG: plan.targetProteinG,
    targetCarbsG: plan.targetCarbsG,
    targetFatG: plan.targetFatG,
    restTargetCalories: plan.restTargetCalories,
    restTargetProteinG: plan.restTargetProteinG,
    restTargetCarbsG: plan.restTargetCarbsG,
    restTargetFatG: plan.restTargetFatG,
    waterLiters: plan.waterLiters,
  }
}

/** What changed since the student last saw the plan, ready to send as a message (website: NotifyStudentDialog). */
export const useChangeSummary = (planId: string | null) =>
  useCoachQuery<{ text: string }>(['plan-change-summary', planId], planId ? `/api/admin/plans/${planId}/change-summary` : null)

/* ---------- editors ---------- */

/** One change to a plan's insides: answers with the whole plan, which goes into the cache. */
function usePlanChange<V>(kind: PlanKind, send: (vars: V) => { path: string; method: 'POST' | 'PUT' | 'DELETE'; body?: unknown }) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (vars: V) => {
      const { path, method, body } = send(vars)
      return request<AnyPlan>(path, { method, body })
    },
    onSuccess: (saved) => {
      if (saved) putPlan(queryClient, saved)
      refreshPlans(queryClient, kind)
    },
  })
}

export function useTrainingEditor() {
  return {
    addDay: usePlanChange('training', ({ planId, name }: { planId: string; name: string }) => ({
      path: `/api/admin/training-plans/${planId}/days`,
      method: 'POST',
      body: { name },
    })),
    renameDay: usePlanChange('training', ({ dayId, name, note }: { dayId: string; name: string; note: string | null }) => ({
      path: `/api/admin/training-plan-days/${dayId}`,
      method: 'PUT',
      body: { name, note },
    })),
    removeDay: usePlanChange('training', (dayId: string) => ({ path: `/api/admin/training-plan-days/${dayId}`, method: 'DELETE' })),
    moveExercises: usePlanChange('training', ({ planId, days }: { planId: string; days: { dayId: string; exerciseIds: string[] }[] }) => ({
      path: `/api/admin/training-plans/${planId}/layout`,
      method: 'PUT',
      body: { days },
    })),
    addExercise: usePlanChange('training', ({ dayId, input }: { dayId: string; input: UpsertPlanExerciseInput }) => ({
      path: `/api/admin/training-plan-days/${dayId}/exercises`,
      method: 'POST',
      body: input,
    })),
    updateExercise: usePlanChange('training', ({ planExerciseId, input }: { planExerciseId: string; input: UpsertPlanExerciseInput }) => ({
      path: `/api/admin/training-plan-exercises/${planExerciseId}`,
      method: 'PUT',
      body: input,
    })),
    removeExercise: usePlanChange('training', (planExerciseId: string) => ({ path: `/api/admin/training-plan-exercises/${planExerciseId}`, method: 'DELETE' })),
    adjustWeights: usePlanChange('training', ({ planId, deltaKg, percent }: { planId: string; deltaKg?: number; percent?: number }) => ({
      path: `/api/admin/training-plans/${planId}/weights`,
      method: 'PUT',
      body: { deltaKg: deltaKg ?? null, percent: percent ?? null },
    })),
  }
}

export function useNutritionEditor() {
  return {
    updatePlan: usePlanChange('nutrition', ({ planId, input }: { planId: string; input: UpsertNutritionPlanInput }) => ({
      path: `/api/admin/nutrition-plans/${planId}`,
      method: 'PUT',
      body: input,
    })),
    addMeal: usePlanChange('nutrition', ({ planId, input }: { planId: string; input: UpsertMealInput }) => ({
      path: `/api/admin/nutrition-plans/${planId}/meals`,
      method: 'POST',
      body: input,
    })),
    updateMeal: usePlanChange('nutrition', ({ mealId, input }: { mealId: string; input: UpsertMealInput }) => ({
      path: `/api/admin/meals/${mealId}`,
      method: 'PUT',
      body: input,
    })),
    removeMeal: usePlanChange('nutrition', (mealId: string) => ({ path: `/api/admin/meals/${mealId}`, method: 'DELETE' })),
    addItem: usePlanChange('nutrition', ({ mealId, input }: { mealId: string; input: UpsertMealItemInput }) => ({
      path: `/api/admin/meals/${mealId}/items`,
      method: 'POST',
      body: input,
    })),
    updateItem: usePlanChange('nutrition', ({ itemId, input }: { itemId: string; input: UpsertMealItemInput }) => ({
      path: `/api/admin/meal-items/${itemId}`,
      method: 'PUT',
      body: input,
    })),
    removeItem: usePlanChange('nutrition', (itemId: string) => ({ path: `/api/admin/meal-items/${itemId}`, method: 'DELETE' })),
  }
}

export function useSaveCardio() {
  return usePlanChange('cardio', ({ planId, name, note, sessions }: { planId: string; name: string; note: string | null; sessions: CardioSession[] }) => ({
    path: `/api/admin/cardio-plans/${planId}`,
    method: 'PUT',
    body: { name, note, sessions },
  }))
}

/* ---------- exercise catalogue ---------- */

const EXERCISES_KEY = ['coach', 'exercises'] as const

export const useExercises = () => useCoachQuery<Exercise[]>(['exercises'], '/api/admin/exercises', [])

export interface ExerciseInput {
  name: string
  muscleGroup: MuscleGroup | null
  videoUrl: string | null
  note: string | null
}

export function useExerciseActions() {
  const request = useApi()
  const queryClient = useQueryClient()
  // A renamed exercise is renamed in every plan too.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: EXERCISES_KEY })
    refreshPlans(queryClient, 'training')
  }
  return {
    create: useMutation({
      mutationFn: (input: ExerciseInput) => request<Exercise>('/api/admin/exercises', { method: 'POST', body: input }),
      onSuccess: refresh,
    }),
    // Left out, `muscleShares` keeps the split the coach set on the website.
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: ExerciseInput }) => request<Exercise>(`/api/admin/exercises/${id}`, { method: 'PUT', body: input }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => request<void>(`/api/admin/exercises/${id}`, { method: 'DELETE' }),
      onSuccess: refresh,
    }),
    setImage: useMutation({
      mutationFn: ({ id, image }: { id: string; image: PickedImage }) => {
        const body = new FormData()
        body.append('file', imagePart(image, 'hareket') as unknown as Blob)
        return request<Exercise>(`/api/admin/exercises/${id}/image`, { method: 'PUT', body })
      },
      onSuccess: refresh,
    }),
    removeImage: useMutation({
      mutationFn: (id: string) => request<Exercise>(`/api/admin/exercises/${id}/image`, { method: 'DELETE' }),
      onSuccess: refresh,
    }),
  }
}
