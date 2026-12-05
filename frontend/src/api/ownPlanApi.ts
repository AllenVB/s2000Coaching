import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useMemberAuth } from '@/context/MemberAuthContext'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type { TrainingPlan, UpsertPlanExerciseInput } from '@/types/training'

/**
 * The member's own programmes (`MemberOwnPlanController`). Every change answers with the whole programme; the list is
 * read again afterwards so "last time" and the day lists stay right.
 */
const OWN_PLANS = ['member-own-plans']

export function useMyOwnPlans() {
  const { session } = useMemberAuth()
  return useQuery({
    queryKey: OWN_PLANS,
    queryFn: () => apiFetch<TrainingPlan[]>('/api/member/own-training-plans', { headers: memberHeaders(session!.token) }),
    enabled: Boolean(session),
  })
}

/** Deleting a day or a programme takes its logged workouts with it, so what is built on them is read again too. */
const AFTER_DELETE = [['member-workout-logs'], ['member-training-stats'], ['member-muscle-load'], ['member-muscle-weeks']]

function useOwnChange<TInput, TResult = unknown>(send: (input: TInput, token: string) => Promise<TResult>, alsoLogs = false) {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TInput) => send(input, session!.token),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: OWN_PLANS })
      if (alsoLogs) for (const queryKey of AFTER_DELETE) void queryClient.invalidateQueries({ queryKey })
    },
  })
}

function call<T>(path: string, method: 'POST' | 'PUT' | 'DELETE', token: string, body?: unknown) {
  return apiFetch<T>(path, {
    method,
    headers: memberHeaders(token),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

export function useCreateOwnPlan() {
  return useOwnChange((name: string, token) => call<TrainingPlan>('/api/member/own-training-plans', 'POST', token, { name }))
}

export function useOwnPlanEdits(planId: string) {
  return {
    rename: useOwnChange((name: string, token) => call<TrainingPlan>(`/api/member/own-training-plans/${planId}`, 'PUT', token, { name })),
    remove: useOwnChange((_: void, token) => call<void>(`/api/member/own-training-plans/${planId}`, 'DELETE', token), true),
    addDay: useOwnChange((name: string, token) => call<TrainingPlan>(`/api/member/own-training-plans/${planId}/days`, 'POST', token, { name })),
    renameDay: useOwnChange(({ dayId, name }: { dayId: string; name: string }, token) =>
      call<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}`, 'PUT', token, { name }),
    ),
    deleteDay: useOwnChange((dayId: string, token) => call<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}`, 'DELETE', token), true),
    addExercise: useOwnChange(({ dayId, input }: { dayId: string; input: UpsertPlanExerciseInput }, token) =>
      call<TrainingPlan>(`/api/member/own-training-plan-days/${dayId}/exercises`, 'POST', token, input),
    ),
    updateExercise: useOwnChange(({ id, input }: { id: string; input: UpsertPlanExerciseInput }, token) =>
      call<TrainingPlan>(`/api/member/own-training-plan-exercises/${id}`, 'PUT', token, input),
    ),
    deleteExercise: useOwnChange((id: string, token) => call<TrainingPlan>(`/api/member/own-training-plan-exercises/${id}`, 'DELETE', token), true),
  }
}
