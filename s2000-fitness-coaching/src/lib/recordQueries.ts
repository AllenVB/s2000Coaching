import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import { imagePart, type PickedImage } from '@/lib/images'
import type { PhotoPose, ProgressPhoto } from '@/types/member'
import type { MonthlyRecord, MonthlyRecordInput } from '@/types/monthlyRecord'

/** Body-figure tables and progress photos (website: monthlyRecordApi, photosApi). Health data: the server checks consent. */
const RECORDS = ['member', 'monthly-records'] as const
const PHOTOS = ['member', 'photos'] as const

function useConsentedMember() {
  const { session } = useAuth()
  return session?.role === 'member' && Boolean(session.member.healthDataConsentAt)
}

export function useMonthlyRecords() {
  const request = useApi()
  return useQuery({
    queryKey: RECORDS,
    queryFn: async () => (await request<MonthlyRecord[]>('/api/member/monthly-records')) ?? [],
    enabled: useConsentedMember(),
  })
}

export function useCreateMonthlyRecord() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MonthlyRecordInput) => request<MonthlyRecord>('/api/member/monthly-records', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RECORDS }),
  })
}

export function usePhotos() {
  const request = useApi()
  return useQuery({
    queryKey: PHOTOS,
    queryFn: async () => (await request<ProgressPhoto[]>('/api/member/photos')) ?? [],
    enabled: useConsentedMember(),
  })
}

export interface UploadPhotoInput {
  image: PickedImage
  takenOn: string
  pose: PhotoPose
  note: string
}

/** One progress photo (one per pose a month); the server re-encodes it and drops its metadata. */
export function useUploadPhoto() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ image, takenOn, pose, note }: UploadPhotoInput) => {
      const body = new FormData()
      // React Native's FormData sends a file by its address: { uri, name, type }.
      body.append('file', imagePart(image, 'foto') as unknown as Blob)
      body.append('takenOn', takenOn)
      body.append('pose', pose)
      if (note.trim()) body.append('note', note.trim())
      return request<ProgressPhoto>('/api/member/photos', { method: 'POST', body })
    },
    onSuccess: (photo) =>
      queryClient.setQueryData<ProgressPhoto[]>(PHOTOS, (old) => [photo, ...(old ?? [])].sort((a, b) => b.takenOn.localeCompare(a.takenOn))),
  })
}
