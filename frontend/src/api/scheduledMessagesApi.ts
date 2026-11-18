import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'

/** A coach message waiting to go out at `sendAt`. */
export interface ScheduledMessage {
  id: string
  memberId: string
  memberName: string
  body: string
  sendAt: string
}

const KEY = ['admin-scheduled-messages']

/** Waiting messages, soonest first: one student's, or everyone's without `memberId`. */
export function useScheduledMessages(memberId?: string) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: [...KEY, memberId ?? 'all'],
    queryFn: () =>
      apiFetch<ScheduledMessage[]>(`/api/admin/messages/scheduled${memberId ? `?memberId=${memberId}` : ''}`, {
        headers: adminHeaders(token!),
      }),
    enabled: Boolean(token),
  })
}

export function useScheduleMessage() {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: { memberIds: string[]; body: string; sendAt: string }) =>
      apiFetch<ScheduledMessage[]>('/api/admin/messages/scheduled', {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export function useCancelScheduledMessage() {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/admin/messages/scheduled/${id}`, { method: 'DELETE', headers: adminHeaders(token!) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

/** What a thread needs to offer "Zamanla" for one student. */
export interface ThreadSchedule {
  pending: ScheduledMessage[]
  schedule: (body: string, sendAt: string) => Promise<unknown>
  cancel: (id: string) => void
  busy: boolean
  error: string | null
}

export function useThreadSchedule(memberId: string): ThreadSchedule {
  const { data } = useScheduledMessages(memberId)
  const schedule = useScheduleMessage()
  const cancel = useCancelScheduledMessage()
  return {
    pending: data ?? [],
    schedule: (body, sendAt) => schedule.mutateAsync({ memberIds: [memberId], body, sendAt }),
    cancel: (id) => cancel.mutate(id),
    busy: schedule.isPending || cancel.isPending,
    error: schedule.error?.message ?? cancel.error?.message ?? null,
  }
}

/** `datetime-local` value (the coach's own clock) for tomorrow at 08:00. */
export function tomorrowAtEight(now: Date = new Date()): string {
  const next = new Date(now)
  next.setDate(now.getDate() + 1)
  return `${localDate(next)}T08:00`
}

/** `YYYY-MM-DD` in the browser's own time zone. */
export function localDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
