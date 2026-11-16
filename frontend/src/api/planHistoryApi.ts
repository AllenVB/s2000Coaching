import { useQuery } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { apiFetch } from '@/lib/api'
import { adminHeaders } from '@/lib/adminSession'

export type PlanKind = 'TRAINING' | 'NUTRITION' | 'CARDIO'

export interface PlanHistoryEntry {
  id: string
  /** The day the plan was changed; the snapshot is how it stood at the end of that day. */
  takenOn: string
  updatedAt: string
  name: string
}

export interface PlanSnapshot {
  id: string
  kind: PlanKind
  planId: string
  takenOn: string
  name: string
  /** The plan as the API returned it that day (TrainingPlan, NutritionPlan or CardioPlan). */
  content: unknown
}

export function usePlanHistory(planId: string) {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: ['admin-plan-history', planId],
    queryFn: () => apiFetch<PlanHistoryEntry[]>(`/api/admin/plans/${planId}/history`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

export function usePlanSnapshot(snapshotId: string | null) {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: ['admin-plan-history', 'snapshot', snapshotId],
    queryFn: () => apiFetch<PlanSnapshot>(`/api/admin/plan-history/${snapshotId}`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token) && snapshotId !== null,
    staleTime: Infinity,
  })
}
