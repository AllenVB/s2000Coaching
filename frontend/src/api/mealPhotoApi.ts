import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetch, apiUpload } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type { MealPhoto, UploadMealPhotoInput } from '@/types/mealPhoto'

/** What the meal diary needs, whoever is looking: the member (who can also add) or the coach. */
export interface MealPhotoSource {
  photos: MealPhoto[] | undefined
  isLoading: boolean
  error: Error | null
  /** Absent for the coach: a member's meals are theirs to add. */
  upload?: (input: UploadMealPhotoInput) => Promise<MealPhoto>
  remove: (id: string) => Promise<void>
  /** Where a photo's bytes are served (`thumb` for the small copy), and the headers that authorise it. */
  contentPath: (photo: MealPhoto, thumb: boolean) => string
  headers: Record<string, string> | null
}

const contentUrl = (base: string) => (photo: MealPhoto, thumb: boolean) =>
  `${base}/${photo.id}/content${thumb ? '?thumb=true' : ''}`

export function useMemberMealPhotos(): MealPhotoSource {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()
  const key = ['member-meal-photos']
  const headers = useMemo(() => (session ? memberHeaders(session.token) : null), [session])

  const list = useQuery({
    queryKey: key,
    queryFn: () => apiFetch<MealPhoto[]>('/api/member/meal-photos', { headers: memberHeaders(session!.token) }),
    enabled: Boolean(session),
  })
  const upload = useMutation({
    mutationFn: (input: UploadMealPhotoInput) => {
      const body = new FormData()
      body.append('file', input.file, 'ogun.jpg')
      body.append('eatenOn', input.eatenOn)
      body.append('slot', input.slot)
      if (input.note.trim()) {
        body.append('note', input.note.trim())
      }
      return apiUpload<MealPhoto>('/api/member/meal-photos', body, memberHeaders(session!.token))
    },
    onSuccess: (created) => {
      queryClient.setQueryData<MealPhoto[]>(key, (old) => [created, ...(old ?? [])])
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/member/meal-photos/${id}`, { method: 'DELETE', headers: memberHeaders(session!.token) }),
    onSuccess: (_, id) => {
      queryClient.setQueryData<MealPhoto[]>(key, (old) => old?.filter((photo) => photo.id !== id))
    },
  })

  return {
    photos: list.data,
    isLoading: list.isLoading,
    error: list.error,
    upload: upload.mutateAsync,
    remove: remove.mutateAsync,
    contentPath: contentUrl('/api/member/meal-photos'),
    headers,
  }
}

export function useCoachMealPhotos(memberId: string): MealPhotoSource {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()
  const key = ['admin-meal-photos', memberId]
  const headers = useMemo(() => (token ? adminHeaders(token) : null), [token])

  const list = useQuery({
    queryKey: key,
    queryFn: () => apiFetch<MealPhoto[]>(`/api/admin/members/${memberId}/meal-photos`, { headers: adminHeaders(token!) }),
    enabled: Boolean(token),
  })
  const remove = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/admin/meal-photos/${id}`, { method: 'DELETE', headers: adminHeaders(token!) }),
    onSuccess: (_, id) => {
      queryClient.setQueryData<MealPhoto[]>(key, (old) => old?.filter((photo) => photo.id !== id))
    },
  })

  return {
    photos: list.data,
    isLoading: list.isLoading,
    error: list.error,
    remove: remove.mutateAsync,
    contentPath: contentUrl('/api/admin/meal-photos'),
    headers,
  }
}
