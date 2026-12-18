import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { CatalogueExercise } from '@/lib/catalogue'
import { api } from '@/lib/client'
import type { LegalSlug } from '@/lib/legal'
import type { CardioPlan } from '@/types/cardio'
import type { Member, UpdateMyProfileBody } from '@/types/member'
import type { NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

/** A legal page from GET /api/site/legal/{slug}. */
export interface LegalDocument {
  slug: string
  title: string
  content: string
  updatedAt: string | null
}

/** The member's active plans; null when the coach has not assigned one yet. */
export function useTrainingPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'training-plan'],
    queryFn: async () => (await request<TrainingPlan | null>('/api/member/training-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

export function useNutritionPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'nutrition-plan'],
    queryFn: async () => (await request<NutritionPlan | null>('/api/member/nutrition-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

export function useCardioPlan() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['member', 'cardio-plan'],
    queryFn: async () => (await request<CardioPlan | null>('/api/member/cardio-plan')) ?? null,
    enabled: session?.role === 'member',
  })
}

/** The coach's students, newest first as the server sends them. */
export function useStudents() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: ['coach', 'members'],
    queryFn: () => request<Member[]>('/api/admin/members'),
    enabled: session?.role === 'coach',
  })
}

/* ---------- open to everyone (no account) ---------- */

/** The exercise catalogue, names and groups only; the programme builder shows it to visitors too. */
export function useCatalogue() {
  return useQuery({
    queryKey: ['public', 'exercises'],
    queryFn: async () => (await api<CatalogueExercise[]>('/api/public/exercises')) ?? [],
    staleTime: 10 * 60_000,
  })
}

/** A legal page as the coach published it on the site. */
export function useLegalDocument(slug: LegalSlug) {
  return useQuery({
    queryKey: ['public', 'legal', slug],
    queryFn: () => api<LegalDocument>(`/api/site/legal/${slug}`),
    staleTime: 10 * 60_000,
  })
}

/* ---------- the member's own programmes ---------- */

const OWN_PLANS = ['member', 'own-plans'] as const

export function useOwnPlans() {
  const request = useApi()
  const { session } = useAuth()
  return useQuery({
    queryKey: OWN_PLANS,
    queryFn: async () => (await request<TrainingPlan[]>('/api/member/own-training-plans')) ?? [],
    enabled: session?.role === 'member',
  })
}

/**
 * Every change to an own programme answers with the whole programme; the list is refreshed from it so the screen
 * never shows a half-saved state.
 */
export function useOwnPlanChange() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ path, method, body }: { path: string; method: 'POST' | 'PUT' | 'DELETE'; body?: unknown }) =>
      request<TrainingPlan | null>(path, { method, body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OWN_PLANS }),
  })
}

/* ---------- privacy (KVKK) ---------- */

/**
 * The health-data consent: given (POST) or taken back (DELETE), as easily one as the other. The answer is the member,
 * which replaces the copy kept with the session.
 */
export function useHealthDataConsent() {
  const request = useApi()
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: (give: boolean) => request<Member>('/api/member/consent/health-data', { method: give ? 'POST' : 'DELETE' }),
    onSuccess: (member) => updateMember(member),
  })
}

/** "Hesabımı sil": sends (true) or takes back (false) the request; the coach deletes the account within 30 days. */
export function useDeletionRequest() {
  const request = useApi()
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: (ask: boolean) => request<Member>('/api/member/deletion-request', { method: ask ? 'POST' : 'DELETE' }),
    onSuccess: (member) => updateMember(member),
  })
}

/* ---------- the member's own details ---------- */

/**
 * The member as the server has them now (the coach may have edited them on the website); the copy kept with the
 * session is replaced when it differs, so the profile and the consent gates read the latest.
 */
export function useMemberProfileSync() {
  const request = useApi()
  const { session, updateMember } = useAuth()
  return useQuery({
    queryKey: ['member', 'me'],
    queryFn: async () => {
      const member = await request<Member>('/api/member/me')
      if (member && session?.role === 'member' && JSON.stringify(member) !== JSON.stringify(session.member)) await updateMember(member)
      return member
    },
    enabled: session?.role === 'member',
  })
}

/** Age, phone, sports background and, with the health-data consent, height and weight. */
export function useUpdateProfile() {
  const request = useApi()
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: (body: UpdateMyProfileBody) => request<Member>('/api/member/me', { method: 'PATCH', body }),
    onSuccess: (member) => updateMember(member),
  })
}

/** Sets or changes the password; the current one is required when one exists. */
export function useChangePassword() {
  const request = useApi()
  const { session, updateMember } = useAuth()
  return useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      request<void>('/api/member/password', { method: 'PUT', body: { currentPassword: currentPassword || null, newPassword } }),
    onSuccess: () => {
      // A member who had no password has one now, which changes what the profile asks.
      if (session?.role === 'member') void updateMember({ ...session.member, hasPassword: true })
    },
  })
}

/** The reminder e-mails: on by default, one tap to turn off. */
export function useSetReminders() {
  const request = useApi()
  const { updateMember } = useAuth()
  return useMutation({
    mutationFn: (enabled: boolean) => request<Member>('/api/member/reminders', { method: 'PUT', body: { enabled } }),
    onSuccess: (member) => updateMember(member),
  })
}
