import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type { CardioPlan, CardioSession } from '@/types/cardio'

const TEMPLATES_KEY = ['admin-cardio-templates']
const memberKey = (memberId: string) => ['admin-member-cardio-plans', memberId]

export function useCardioTemplates() {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: TEMPLATES_KEY,
    queryFn: () => apiFetch<CardioPlan[]>('/api/admin/cardio-plan-templates', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

export function useMemberCardioPlans(memberId: string) {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: memberKey(memberId),
    queryFn: () => apiFetch<CardioPlan[]>(`/api/admin/members/${memberId}/cardio-plans`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token) && memberId !== '',
  })
}

function useInvalidateCardio() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: TEMPLATES_KEY })
    queryClient.invalidateQueries({ queryKey: ['admin-member-cardio-plans'] })
  }
}

export function useCreateCardioTemplate() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateCardio()
  return useMutation({
    mutationFn: (name: string) =>
      apiFetch<CardioPlan>('/api/admin/cardio-plan-templates', {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify({ name }),
      }),
    onSuccess: invalidate,
  })
}

export function useCreateMemberCardioPlan(memberId: string) {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateCardio()
  return useMutation({
    mutationFn: ({ name, templateId }: { name: string; templateId?: string }) =>
      apiFetch<CardioPlan>(`/api/admin/members/${memberId}/cardio-plans${templateId ? `?templateId=${templateId}` : ''}`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify({ name }),
      }),
    onSuccess: invalidate,
  })
}

export function useSaveCardioPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateCardio()
  return useMutation({
    mutationFn: ({ planId, name, note, sessions }: { planId: string; name: string; note: string | null; sessions: CardioSession[] }) =>
      apiFetch<CardioPlan>(`/api/admin/cardio-plans/${planId}`, {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify({ name, note, sessions }),
      }),
    onSuccess: invalidate,
  })
}

export function useActivateCardioPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateCardio()
  return useMutation({
    mutationFn: (planId: string) =>
      apiFetch<CardioPlan>(`/api/admin/cardio-plans/${planId}/activation`, { method: 'POST', headers: adminHeaders(token!) }),
    onSuccess: invalidate,
  })
}

export function useDeleteCardioPlan() {
  const { token } = useAdminAuth()
  const invalidate = useInvalidateCardio()
  return useMutation({
    mutationFn: (planId: string) =>
      apiFetch<void>(`/api/admin/cardio-plans/${planId}`, { method: 'DELETE', headers: adminHeaders(token!) }),
    onSuccess: invalidate,
  })
}

export function useAssignCardioPlan() {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ planId, memberIds }: { planId: string; memberIds: string[] }) =>
      apiFetch<{ assigned: number }>(`/api/admin/cardio-plans/${planId}/assignments`, {
        method: 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify({ memberIds }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-member-cardio-plans'] }),
  })
}

/** The member's active cardio plan; null when the coach has not assigned one (204). */
export function useMyCardioPlan() {
  const { session } = useMemberAuth()
  return useQuery({
    queryKey: ['member-cardio-plan'],
    queryFn: async () => (await apiFetch<CardioPlan | undefined>('/api/member/cardio-plan', { headers: memberHeaders(session!.token) })) ?? null,
    enabled: Boolean(session),
  })
}
