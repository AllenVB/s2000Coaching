import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type {
  NutritionPlan,
  UpsertMealInput,
  UpsertMealItemInput,
  UpsertNutritionPlanInput,
} from '@/types/nutrition'

const TEMPLATES_KEY = ['admin-nutrition-templates']
const memberPlansKey = (memberId: string) => ['admin-member-nutrition-plans', memberId]

export function useNutritionTemplates() {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: TEMPLATES_KEY,
    queryFn: () =>
      apiFetch<NutritionPlan[]>('/api/admin/nutrition-plan-templates', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

export function useMemberNutritionPlans(memberId: string) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: memberPlansKey(memberId),
    queryFn: () =>
      apiFetch<NutritionPlan[]>(`/api/admin/members/${memberId}/nutrition-plans`, {
        headers: adminHeaders(token!),
      }),
    enabled: Boolean(token) && memberId !== '',
  })
}

/** Every edit answers with the whole plan, so the two lists it can appear in are refetched. */
function useInvalidateNutrition() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: TEMPLATES_KEY })
    queryClient.invalidateQueries({ queryKey: ['admin-member-nutrition-plans'] })
  }
}

export function useCreateNutritionTemplate() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ input, blank }: { input: UpsertNutritionPlanInput; blank?: boolean }) =>
      apiFetch<NutritionPlan>(`/api/admin/nutrition-plan-templates${blank ? '?blank=true' : ''}`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useCreateMemberNutritionPlan(memberId: string) {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    // Without a template the server starts the plan from the standard scheme; `blank` opts out.
    mutationFn: ({
      input,
      templateId,
      blank,
    }: {
      input: UpsertNutritionPlanInput
      templateId?: string
      blank?: boolean
    }) => {
      const query = templateId ? `?templateId=${templateId}` : blank ? '?blank=true' : ''
      return apiFetch<NutritionPlan>(`/api/admin/members/${memberId}/nutrition-plans${query}`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      })
    },
    onSuccess: invalidate,
  })
}

export function useUpdateNutritionPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ planId, input }: { planId: string; input: UpsertNutritionPlanInput }) =>
      apiFetch<NutritionPlan>(`/api/admin/nutrition-plans/${planId}`, {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useActivateNutritionPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ planId }: { planId: string }) =>
      apiFetch<NutritionPlan>(`/api/admin/nutrition-plans/${planId}/activation`, {
        method: 'POST',
        headers: adminHeaders(token!),
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteNutritionPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ planId }: { planId: string }) =>
      apiFetch<void>(`/api/admin/nutrition-plans/${planId}`, {
        method: 'DELETE',
        headers: adminHeaders(token!),
      }),
    onSuccess: invalidate,
  })
}

/** Saves a drag-and-drop rearrangement: every meal block in order, each with its foods in order. */
export function useArrangeNutritionPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ planId, meals }: { planId: string; meals: { mealId: string; itemIds: string[] }[] }) =>
      apiFetch<NutritionPlan>(`/api/admin/nutrition-plans/${planId}/layout`, {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify({ meals }),
      }),
    onSuccess: invalidate,
  })
}

export function useAddMeal() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ planId, input }: { planId: string; input: UpsertMealInput }) =>
      apiFetch<NutritionPlan>(`/api/admin/nutrition-plans/${planId}/meals`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateMeal() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ mealId, input }: { mealId: string; input: UpsertMealInput }) =>
      apiFetch<NutritionPlan>(`/api/admin/meals/${mealId}`, {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteMeal() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ mealId }: { mealId: string }) =>
      apiFetch<NutritionPlan>(`/api/admin/meals/${mealId}`, {
        method: 'DELETE',
        headers: adminHeaders(token!),
      }),
    onSuccess: invalidate,
  })
}

export function useAddMealItem() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ mealId, input }: { mealId: string; input: UpsertMealItemInput }) =>
      apiFetch<NutritionPlan>(`/api/admin/meals/${mealId}/items`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

/** Replaces the whole item, so a cell edit has to send the row's other fields back unchanged. */
export function useUpdateMealItem() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ itemId, input }: { itemId: string; input: UpsertMealItemInput }) =>
      apiFetch<NutritionPlan>(`/api/admin/meal-items/${itemId}`, {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteMealItem() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateNutrition()

  return useMutation({
    mutationFn: ({ itemId }: { itemId: string }) =>
      apiFetch<NutritionPlan>(`/api/admin/meal-items/${itemId}`, {
        method: 'DELETE',
        headers: adminHeaders(token!),
      }),
    onSuccess: invalidate,
  })
}

export function useMyNutritionPlan() {
  const { session } = useMemberAuth()

  return useQuery({
    queryKey: ['member-nutrition-plan'],
    // 204 means "nothing assigned yet", which is not an error — but react-query rejects
    // `undefined` as data, so it is normalised to null.
    queryFn: () =>
      apiFetch<NutritionPlan | null>('/api/member/nutrition-plan', {
        headers: memberHeaders(session!.token),
      }).then((plan) => plan ?? null),
    enabled: Boolean(session),
  })
}

/** Gives each member their own active copy (meals and targets) of a template or of another member's plan. */
export function useAssignNutritionPlan() {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ planId, memberIds }: { planId: string; memberIds: string[] }) =>
      apiFetch<{ assigned: number }>(`/api/admin/nutrition-plans/${planId}/assignments`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify({ memberIds }),
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  })
}
