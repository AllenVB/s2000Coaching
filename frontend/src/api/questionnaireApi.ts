import { useQuery } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import type { Questionnaire } from '@/types/questionnaire'

export function useMemberQuestionnaire(memberId: string) {
  const { token } = useAdminAuth()

  return useQuery({
    queryKey: ['admin-member-questionnaire', memberId],
    queryFn: () =>
      apiFetch<Questionnaire>(`/api/admin/members/${memberId}/questionnaire`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}
