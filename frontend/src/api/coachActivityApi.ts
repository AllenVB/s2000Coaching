import { useQuery } from '@tanstack/react-query'

import { apiFetch } from '@/lib/api'
import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import type { CoachActivity } from '@/types/coachActivity'

export const COACH_ACTIVITY_KEY = ['admin', 'coach-activity'] as const

/**
 * How often the panel asks again while a management page is open. Short enough that a session
 * saved during a call shows up in the conversation, long enough not to hammer the server;
 * react-query stops polling while the tab is in the background.
 */
const POLL_MS = 20_000

export function useCoachActivity(limit = 25) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: [...COACH_ACTIVITY_KEY, limit],
    queryFn: () =>
      apiFetch<CoachActivity[]>(`/api/admin/activity?limit=${limit}`, {
        headers: adminHeaders(token!),
      }),
    enabled: Boolean(token),
    refetchInterval: POLL_MS,
  })
}
