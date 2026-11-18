import { useQuery } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'

export interface CommunicationMetrics {
  activeStudents: number
  coachMessages: number
  studentMessages: number
  /** Last 7 days, both directions, per active student. */
  messagesPerStudent: number
  averageReplyMinutes: number | null
  replies: number
  waitingOver24h: number
  /** Monday of the last finished week. */
  checkInWeek: string
  checkInsSubmitted: number
  moodAnswered: number
  silentCount: number
  silent: { memberId: string; fullName: string; lastMessageAt: string | null }[]
}

export function useCommunicationMetrics() {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: ['admin-communication-metrics'],
    queryFn: () => apiFetch<CommunicationMetrics>('/api/admin/communication/metrics', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}
