import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch } from '@/lib/api'
import type { SaveTrainingSystemInput, TrainingSystem } from '@/types/trainingSystem'

const KEY = ['admin-training-systems']

/** The coach's library of training systems, picked when writing a plan exercise. */
export function useTrainingSystems() {
  const { token } = useAdminAuth()
  return useQuery({
    queryKey: KEY,
    queryFn: () => apiFetch<TrainingSystem[]>('/api/admin/training-systems', { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
}

/** Plans carry a copy of the system's text, so every plan list is read again after the library changes. */
function useAfterChange() {
  const queryClient = useQueryClient()
  return () => Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ['admin-plan-templates'] }), queryClient.invalidateQueries({ queryKey: ['admin-member-plans'] })])
}

export function useSaveTrainingSystem() {
  const { token } = useAdminAuth()
  const afterChange = useAfterChange()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: SaveTrainingSystemInput }) =>
      apiFetch<TrainingSystem>(id ? `/api/admin/training-systems/${id}` : '/api/admin/training-systems', {
        method: id ? 'PUT' : 'POST',
        headers: adminHeaders(token!),
        body: JSON.stringify(input),
      }),
    onSuccess: afterChange,
  })
}

export function useDeleteTrainingSystem() {
  const { token } = useAdminAuth()
  const afterChange = useAfterChange()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/admin/training-systems/${id}`, { method: 'DELETE', headers: adminHeaders(token!) }),
    onSuccess: afterChange,
  })
}
