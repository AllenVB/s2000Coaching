import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiFetch } from '@/lib/api'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { memberHeaders } from '@/lib/memberSession'
import type { MemberNotification } from '@/types/memberNotification'
import type { UnreadSummary } from '@/types/message'

const KEY = ['member', 'notifications'] as const
const UNREAD_KEY = ['member', 'notifications', 'unread'] as const

/** The badge keeps polling while a member page is open; the list is only fetched when opened. */
const BADGE_POLL_MS = 30_000

export function useMyNotifications(enabled: boolean) {
  const { session } = useMemberAuth()

  return useQuery({
    queryKey: KEY,
    queryFn: () =>
      apiFetch<MemberNotification[]>('/api/member/notifications', {
        headers: memberHeaders(session!.token),
      }),
    enabled: enabled && Boolean(session),
  })
}

export function useMyUnreadNotifications() {
  const { session } = useMemberAuth()

  return useQuery({
    queryKey: UNREAD_KEY,
    queryFn: () =>
      apiFetch<UnreadSummary>('/api/member/notifications/unread', {
        headers: memberHeaders(session!.token),
      }),
    enabled: Boolean(session),
    refetchInterval: BADGE_POLL_MS,
  })
}

/** Opening the panel marks it read; the badge and the list are both refreshed from the answer. */
export function useMarkNotificationsRead() {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()

  return useMutation({
    // Opening the bell marks it read: the tap already ticked, a second "saved" buzz would be noise.
    meta: { haptic: false },
    mutationFn: () =>
      apiFetch<UnreadSummary>('/api/member/notifications/read', {
        method: 'POST',
        headers: memberHeaders(session!.token),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: UNREAD_KEY })
      void queryClient.invalidateQueries({ queryKey: KEY })
    },
  })
}
