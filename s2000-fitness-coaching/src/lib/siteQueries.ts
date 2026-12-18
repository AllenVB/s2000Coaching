import { useMutation, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/client'
import { useApi, useAuth } from '@/lib/auth'
import { useCoachQuery } from '@/lib/coachQueries'
import type { ExperienceCategory } from '@/types/experience'
import type { MailTestResponse } from '@/types/member'
import type { AdminSiteSettings, SiteSocial } from '@/types/site'

/* ---------- pre-assessment requests from the website (website: leadsApi) ---------- */

export type LeadStatus = 'NEW' | 'CONTACTED'

export interface Lead {
  id: string
  fullName: string
  phone: string
  email: string | null
  goal: string
  level: string | null
  heightCm: number | null
  weightKg: number | null
  note: string | null
  status: LeadStatus
  createdAt: string
}

export const useLeads = () => useCoachQuery<Lead[]>(['leads'], '/api/admin/leads', [])

function useLeadChange<T>(run: (request: ReturnType<typeof useApi>, input: T) => Promise<unknown>) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => run(request, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'leads'] }),
  })
}

export const useSetLeadStatus = () =>
  useLeadChange((request, { id, status }: { id: string; status: LeadStatus }) =>
    request(`/api/admin/leads/${id}/status?status=${status}`, { method: 'PUT' }),
  )
export const useDeleteLead = () => useLeadChange((request, id: string) => request(`/api/admin/leads/${id}`, { method: 'DELETE' }))

/* ---------- visitors (website: analyticsApi) ---------- */

export interface Count {
  label: string
  count: number
}

/** The website's summary, less the sales funnel (no sales in the app). */
export interface AnalyticsSummary {
  days: number
  from: string
  to: string
  geoAvailable: boolean
  geoSource?: 'DB-IP' | 'MaxMind' | null
  totals: { visitors: number; visits: number; pageViews: number }
  daily: { date: string; visitors: number; pageViews: number }[]
  pages: Count[]
  sources: Count[]
  countries: Count[]
  cities: Count[]
  devices: Count[]
  browsers: Count[]
}

export const useAnalytics = (days: number) => useCoachQuery<AnalyticsSummary>(['analytics', days], `/api/admin/analytics?days=${days}`)

/* ---------- the public site's settings (website: siteApi) ---------- */

const SETTINGS = ['coach', 'site-settings']

export const useSiteSettings = () => useCoachQuery<AdminSiteSettings>(['site-settings'], '/api/admin/site-settings')

function useSiteUpdate<T>(path: (input: T) => string, body: (input: T) => unknown) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => request<AdminSiteSettings>(path(input), { method: 'PUT', body: body(input) }),
    onSuccess: (saved) => queryClient.setQueryData(SETTINGS, saved),
  })
}

export const useUpdateSocial = () =>
  useSiteUpdate<SiteSocial>(
    () => '/api/admin/site-settings/social',
    (input) => ({ instagram: input.instagram ?? '', youtube: input.youtube ?? '', whatsapp: input.whatsapp ?? '' }),
  )
export const useUpdateLegal = () =>
  useSiteUpdate<{ slug: string; content: string }>(
    (input) => `/api/admin/site-settings/legal/${input.slug}`,
    (input) => ({ content: input.content }),
  )

/** "Tecrübelerim": the coach's notes by category and topic (read only, as on the website). */
export const useExperience = () => useCoachQuery<ExperienceCategory[]>(['experience'], '/api/experience-categories', [])

/* ---------- the coach's own account (website: coachAuthApi) ---------- */

/**
 * A wrong current password comes back as 401, which elsewhere means the session has ended: this request is sent
 * without useApi's sign-out, so a typo shows "Mevcut şifre hatalı." instead of throwing the coach out. On success the
 * server closes every session of the account, this one too.
 */
export function useChangeCoachPassword() {
  const { session } = useAuth()
  return useMutation({
    mutationFn: (input: { currentPassword: string; newPassword: string }) =>
      api<void>('/api/admin/auth/password', { method: 'POST', body: input, token: session?.token }),
  })
}

export function useSendTestMail() {
  const request = useApi()
  return useMutation({ mutationFn: () => request<MailTestResponse>('/api/admin/mail/test', { method: 'POST' }) })
}
