import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'

const KEY = ['admin-welcome-message']

export function useWelcomeMessage() {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: KEY,
    queryFn: () => apiFetch<{ text: string }>('/api/admin/messages/welcome', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

export function useSaveWelcomeMessage() {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (text: string) =>
      apiFetch<{ text: string }>('/api/admin/messages/welcome', {
        method: 'PUT',
        headers: adminHeaders(token!),
        body: JSON.stringify({ text }),
      }),
    onSuccess: (saved) => queryClient.setQueryData(KEY, saved),
  })
}

/** What a student called "Ayşe Yılmaz" would read: the same rule as the server's. */
export function previewOf(text: string, fullName = 'Ayşe Yılmaz'): string {
  const first = fullName.trim().split(/\s+/)[0] ?? ''
  return text.replace(/\{adsoyad\}/gi, fullName).replace(/\{ad\}/gi, first)
}
