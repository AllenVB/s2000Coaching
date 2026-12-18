import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { imagePart, type PickedImage } from '@/lib/images'
import { MAX_VOICE_SECONDS, voicePart } from '@/lib/voice'
import type { CreateFormCheckInput, FormCheck } from '@/types/formCheck'
import type { MemberNotification } from '@/types/memberNotification'
import type { Message, UnreadSummary } from '@/types/message'

/**
 * The member's conversation with the coach, form checks, appointments and notifications (website: messagesApi,
 * formCheckApi, appointmentsApi, memberNotificationApi). Badges are polled while the app is open.
 */
export const MESSAGES = ['member', 'messages'] as const
const UNREAD = ['member', 'messages', 'unread'] as const
const FORM_CHECKS = ['member', 'form-checks'] as const
const APPOINTMENTS = ['member', 'appointments'] as const
const NOTIFICATIONS = ['member', 'notifications'] as const
const NOTIFICATIONS_UNREAD = ['member', 'notifications', 'unread'] as const
const BADGE_POLL_MS = 60_000

export interface OpenSlot {
  id: string
  startsAt: string
  durationMinutes: number
}

export interface MyBooking extends OpenSlot {
  meetingLink: string | null
}

function useMemberEnabled() {
  const { session } = useAuth()
  return session?.role === 'member'
}

/** Opening the thread marks the coach's messages read on the server, so the badge is refreshed with it. */
export function useMessages() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: MESSAGES,
    queryFn: async () => {
      const messages = (await request<Message[]>('/api/member/messages')) ?? []
      void queryClient.invalidateQueries({ queryKey: UNREAD })
      return messages
    },
    enabled: useMemberEnabled(),
    refetchInterval: BADGE_POLL_MS,
  })
}

export function useUnreadMessages() {
  const request = useApi()
  return useQuery({
    queryKey: UNREAD,
    queryFn: () => request<UnreadSummary>('/api/member/messages/unread'),
    enabled: useMemberEnabled(),
    refetchInterval: BADGE_POLL_MS,
  })
}

export function useSendMessage() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => request<Message>('/api/member/messages', { method: 'POST', body: { body } }),
    onSuccess: (sent) => queryClient.setQueryData<Message[]>(MESSAGES, (old) => [...(old ?? []), sent]),
  })
}

/**
 * A photo in the conversation (multipart, kind IMAGE). `path` is the member's or the coach's upload address and `key`
 * the thread it lands in. A member needs the health-data consent for it (the server checks).
 */
export function useSendPhotoMessage(path: string, key: readonly unknown[]) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ image, caption }: { image: PickedImage; caption: string }) => {
      const body = new FormData()
      body.append('file', imagePart(image, 'foto') as unknown as Blob)
      body.append('kind', 'IMAGE')
      if (caption) body.append('caption', caption)
      return request<Message>(path, { method: 'POST', body })
    },
    onSuccess: (sent) => queryClient.setQueryData<Message[]>(key, (old) => [...(old ?? []), sent]),
  })
}

/** A voice message: an .m4a recorded on the phone, with its length in seconds. */
export function useSendVoiceMessage(path: string, key: readonly unknown[]) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ uri, seconds }: { uri: string; seconds: number }) => {
      const body = new FormData()
      body.append('file', voicePart(uri) as unknown as Blob)
      body.append('kind', 'AUDIO')
      body.append('durationSeconds', String(Math.min(MAX_VOICE_SECONDS, Math.round(seconds))))
      return request<Message>(path, { method: 'POST', body })
    },
    onSuccess: (sent) => queryClient.setQueryData<Message[]>(key, (old) => [...(old ?? []), sent]),
  })
}

export function useFormChecks() {
  const request = useApi()
  return useQuery({
    queryKey: FORM_CHECKS,
    queryFn: async () => (await request<FormCheck[]>('/api/member/form-checks')) ?? [],
    enabled: useMemberEnabled(),
  })
}

export function useCreateFormCheck() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateFormCheckInput) => request<FormCheck>('/api/member/form-checks', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FORM_CHECKS }),
  })
}

export function useDeleteFormCheck() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/member/form-checks/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FORM_CHECKS }),
  })
}

export function useAppointments() {
  const request = useApi()
  return useQuery({
    queryKey: APPOINTMENTS,
    queryFn: async () => (await request<{ open: OpenSlot[]; mine: MyBooking[] }>('/api/member/appointments')) ?? { open: [], mine: [] },
    enabled: useMemberEnabled(),
  })
}

/** Taking (POST) or giving back (DELETE) a slot; either way the list has moved on, so it is fetched again. */
export function useBooking() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, book }: { id: string; book: boolean }) =>
      request<unknown>(`/api/member/appointments/${id}/booking`, { method: book ? 'POST' : 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPOINTMENTS }),
  })
}

export function useNotifications() {
  const request = useApi()
  return useQuery({
    queryKey: NOTIFICATIONS,
    queryFn: async () => (await request<MemberNotification[]>('/api/member/notifications')) ?? [],
    enabled: useMemberEnabled(),
  })
}

export function useUnreadNotifications() {
  const request = useApi()
  return useQuery({
    queryKey: NOTIFICATIONS_UNREAD,
    queryFn: () => request<UnreadSummary>('/api/member/notifications/unread'),
    enabled: useMemberEnabled(),
    refetchInterval: BADGE_POLL_MS,
  })
}

/** Opening the list marks it read. */
export function useMarkNotificationsRead() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => request<UnreadSummary>('/api/member/notifications/read', { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_UNREAD })
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS })
    },
  })
}

export function useDeleteNotification() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/member/notifications/${id}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['member', 'notifications'] }),
  })
}

export function useClearNotifications() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => request<void>('/api/member/notifications', { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['member', 'notifications'] }),
  })
}
