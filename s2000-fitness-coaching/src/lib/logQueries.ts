import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { Activity, UpsertActivityInput } from '@/types/activity'
import type { Intake, UpsertIntakeInput } from '@/types/intake'
import type { SaveWorkoutLogInput, TrainingStats, WorkoutLog } from '@/types/training'

/**
 * What the member writes down day by day (website: frontend/src/api/trainingApi, intakeApi, activityApi). The API
 * upserts food and activity by date, and a workout by day and date, so saving a day that exists corrects it.
 */
const WORKOUT_LOGS = ['member', 'workout-logs'] as const
const TRAINING_STATS = ['member', 'training-stats'] as const
const INTAKE = ['member', 'intake'] as const
const ACTIVITY = ['member', 'activity'] as const

function useMemberEnabled() {
  const { session } = useAuth()
  return session?.role === 'member'
}

export function useWorkoutLogs() {
  const request = useApi()
  return useQuery({
    queryKey: WORKOUT_LOGS,
    queryFn: async () => (await request<WorkoutLog[]>('/api/member/workout-logs')) ?? [],
    enabled: useMemberEnabled(),
  })
}

/** Records, weekly volume and next-session suggestions. */
export function useTrainingStats() {
  const request = useApi()
  return useQuery({
    queryKey: TRAINING_STATS,
    queryFn: () => request<TrainingStats>('/api/member/training-stats'),
    enabled: useMemberEnabled(),
  })
}

/** A save or a delete changes the logs, the stats and the plan (which carries "last performed"). */
function useWorkoutRefresh() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: WORKOUT_LOGS })
    void queryClient.invalidateQueries({ queryKey: TRAINING_STATS })
    void queryClient.invalidateQueries({ queryKey: ['member', 'training-plan'] })
    void queryClient.invalidateQueries({ queryKey: ['member', 'own-plans'] })
  }
}

export function useSaveWorkoutLog() {
  const request = useApi()
  const refresh = useWorkoutRefresh()
  return useMutation({
    mutationFn: (input: SaveWorkoutLogInput) => request<WorkoutLog>('/api/member/workout-logs', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useDeleteWorkoutLog() {
  const request = useApi()
  const refresh = useWorkoutRefresh()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/member/workout-logs/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  })
}

export function useIntake() {
  const request = useApi()
  return useQuery({
    queryKey: INTAKE,
    queryFn: async () => (await request<Intake[]>('/api/member/intake')) ?? [],
    enabled: useMemberEnabled(),
  })
}

export function useSaveIntake() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpsertIntakeInput) => request<Intake>('/api/member/intake', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INTAKE }),
  })
}

export function useDeleteIntake() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/member/intake/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: INTAKE }),
  })
}

export function useActivity() {
  const request = useApi()
  return useQuery({
    queryKey: ACTIVITY,
    queryFn: async () => (await request<Activity[]>('/api/member/activity')) ?? [],
    enabled: useMemberEnabled(),
  })
}

export function useSaveActivity() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpsertActivityInput) => request<Activity>('/api/member/activity', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ACTIVITY }),
  })
}

export function useDeleteActivity() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/member/activity/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ACTIVITY }),
  })
}
