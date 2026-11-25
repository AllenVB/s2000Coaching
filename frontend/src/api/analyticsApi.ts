import { useQuery } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'

export interface Count {
  label: string
  count: number
}

export interface AnalyticsSummary {
  days: number
  from: string
  to: string
  geoAvailable: boolean
  /** Whose IP-to-city data is in use, for the attribution its licence asks for; null without a database. */
  geoSource?: 'DB-IP' | 'MaxMind' | null
  totals: { visitors: number; visits: number; pageViews: number }
  daily: { date: string; visitors: number; pageViews: number }[]
  pages: Count[]
  sources: Count[]
  countries: Count[]
  cities: Count[]
  devices: Count[]
  browsers: Count[]
  funnel: {
    visitors: number
    viewedPackages: number
    addedPackage: number
    openedCheckout: number
    leads: number
    registrations: number
    paidOrders: number
  }
}

export interface Acquisition {
  id: string
  kind: 'LEAD' | 'MEMBER'
  subjectId: string
  name: string | null
  email: string | null
  phone: string | null
  status: string | null
  paid: boolean
  source: string
  landingPath: string | null
  country: string | null
  region: string | null
  city: string | null
  createdAt: string
}

export function useAnalyticsSummary(days: number) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: ['admin-analytics', days],
    queryFn: () => apiFetch<AnalyticsSummary>(`/api/admin/analytics?days=${days}`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
    refetchInterval: 60 * 1000,
  })
}

export function useAcquisitions() {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: ['admin-analytics-people'],
    queryFn: () => apiFetch<Acquisition[]>('/api/admin/analytics/people?limit=50', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
    refetchInterval: 60 * 1000,
  })
}
