import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'

/** A time the coach opened, as the coach sees it. */
export interface CoachSlot {
  id: string
  startsAt: string
  durationMinutes: number
  memberId: string | null
  memberName: string | null
  bookedAt: string | null
  meetingLink: string | null
}

export interface OpenSlot {
  id: string
  startsAt: string
  durationMinutes: number
}

export interface MyBooking extends OpenSlot {
  meetingLink: string | null
}

const COACH_KEY = ['admin-appointments']
const MEMBER_KEY = ['member-appointments']

export function useAppointments() {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: COACH_KEY,
    queryFn: () => apiFetch<CoachSlot[]>('/api/admin/appointments', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

function useCoachMutation<T, R>(run: (token: string, input: T) => Promise<R>) {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => run(token!, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COACH_KEY })
      queryClient.invalidateQueries({ queryKey: ['admin-attention'] })
    },
  })
}

export function useOpenSlots() {
  return useCoachMutation((token, input: { startsAt: string[]; durationMinutes: number }) =>
    apiFetch<CoachSlot[]>('/api/admin/appointments', { method: 'POST', headers: adminHeaders(token), body: JSON.stringify(input) }),
  )
}

export function useSetMeetingLink() {
  return useCoachMutation((token, input: { id: string; meetingLink: string }) =>
    apiFetch<CoachSlot>(`/api/admin/appointments/${input.id}/link`, {
      method: 'PUT',
      headers: adminHeaders(token),
      body: JSON.stringify({ meetingLink: input.meetingLink }),
    }),
  )
}

export function useRemoveSlot() {
  return useCoachMutation((token, id: string) =>
    apiFetch<void>(`/api/admin/appointments/${id}`, { method: 'DELETE', headers: adminHeaders(token) }),
  )
}

export function useMyAppointments() {
  const { session } = useMemberAuth()
  return useQuery({
    queryKey: MEMBER_KEY,
    queryFn: () =>
      apiFetch<{ open: OpenSlot[]; mine: MyBooking[] }>('/api/member/appointments', { headers: memberHeaders(session!.token) }),
    enabled: Boolean(session),
  })
}

function useMemberMutation(method: 'POST' | 'DELETE') {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<unknown>(`/api/member/appointments/${id}/booking`, { method, headers: memberHeaders(session!.token) }),
    // Taken or not, the list has moved on: show what is open now.
    onSettled: () => queryClient.invalidateQueries({ queryKey: MEMBER_KEY }),
  })
}

export const useBookSlot = () => useMemberMutation('POST')
export const useCancelBooking = () => useMemberMutation('DELETE')

/** "Perşembe, 19 Kasım" */
export function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "10:30" */
export function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
}

/** Slots grouped under their day, keeping the order they came in (soonest first). */
export function byDay<T extends { startsAt: string }>(slots: T[]): { day: string; slots: T[] }[] {
  const groups: { day: string; slots: T[] }[] = []
  for (const slot of slots) {
    const day = dayLabel(slot.startsAt)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.slots.push(slot)
    else groups.push({ day, slots: [slot] })
  }
  return groups
}

/** Only an https address becomes a link; anything else ("WhatsApp'tan arayacağım") is shown as text. */
export function isWebLink(value: string | null): value is string {
  return value != null && /^https:\/\/\S+$/i.test(value.trim())
}

/**
 * The start times of back-to-back calls from `from` to `to` on `date` (all the coach's own clock), each
 * `durationMinutes` long; the last one ends by `to`.
 */
export function slotTimes(date: string, from: string, to: string, durationMinutes: number): string[] {
  if (!date || !from || !to || durationMinutes <= 0) return []
  const start = new Date(`${date}T${from}`)
  const end = new Date(`${date}T${to}`)
  const times: string[] = []
  for (let at = start; at.getTime() + durationMinutes * 60_000 <= end.getTime(); at = new Date(at.getTime() + durationMinutes * 60_000)) {
    times.push(at.toISOString())
    if (times.length >= 50) break
  }
  return times
}
