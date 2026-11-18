import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type { DailyMood } from '@/types/mood'

const MEMBER_KEY = ['member-mood']

/** The member's last 30 days, oldest first. */
export function useMyMoods(enabled = true) {
  const { session } = useMemberAuth()

  return useQuery({
    queryKey: MEMBER_KEY,
    queryFn: () => apiFetch<DailyMood[]>('/api/member/mood', { headers: memberHeaders(session!.token) }),
    enabled: Boolean(session) && enabled,
  })
}

export function useSaveTodayMood() {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: Omit<DailyMood, 'day'>) =>
      apiFetch<DailyMood>('/api/member/mood/today', {
        method: 'PUT',
        headers: memberHeaders(session!.token),
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEMBER_KEY }),
  })
}

export function useMemberMoods(memberId: string) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: ['admin-member-mood', memberId],
    queryFn: () => apiFetch<DailyMood[]>(`/api/admin/members/${memberId}/mood`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}
