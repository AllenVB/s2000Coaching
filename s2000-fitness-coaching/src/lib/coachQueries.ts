import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useApi, useAuth } from '@/lib/auth'
import type { Activity } from '@/types/activity'
import type { AdminDashboard, Attention, CoachNote, UpdateMemberInput } from '@/types/admin'
import type { BodyAnalysis } from '@/types/caseStudy'
import type { CardioPlan } from '@/types/cardio'
import type { CheckIn } from '@/types/checkIn'
import type { FormCheck } from '@/types/formCheck'
import type { Intake } from '@/types/intake'
import type { Measurement } from '@/types/measurement'
import type { Member, ProgressPhoto } from '@/types/member'
import type { ConversationSummary, Message, UnreadSummary } from '@/types/message'
import type { MonthlyRecord } from '@/types/monthlyRecord'
import type { NutritionPlan } from '@/types/nutrition'
import type { Questionnaire } from '@/types/questionnaire'
import type { CreateStoryInput, Story, UpdateStoryInput } from '@/types/story'
import type { TrainingPlan, TrainingStats, WorkoutLog } from '@/types/training'

/**
 * The coach's side (website: adminMembersApi, messagesApi, trainingApi, appointmentsApi …). Every query waits for a
 * coach session; one student's queries are keyed by the student, so two open files never share data.
 */
const BADGE_POLL_MS = 60_000

export interface CoachSlot {
  id: string
  startsAt: string
  durationMinutes: number
  memberId: string | null
  memberName: string | null
  bookedAt: string | null
  meetingLink: string | null
}

function useCoachEnabled() {
  const { session } = useAuth()
  return session?.role === 'coach'
}

export function useCoachQuery<T>(key: readonly unknown[], path: string | null, fallback?: T, refetchInterval?: number) {
  const request = useApi()
  const enabled = useCoachEnabled() && path !== null
  return useQuery({
    queryKey: ['coach', ...key],
    queryFn: async () => ((await request<T>(path as string)) ?? fallback) as T,
    enabled,
    refetchInterval,
  })
}

/* ---------- panel ---------- */

export const useDashboard = () => useCoachQuery<AdminDashboard>(['dashboard'], '/api/admin/dashboard')
export const useAttention = () => useCoachQuery<Attention>(['attention'], '/api/admin/attention')

/* ---------- one student ---------- */

export const useStudent = (id: string) => useCoachQuery<Member>(['member', id], `/api/admin/members/${id}`)
export const useStudentWorkouts = (id: string) => useCoachQuery<WorkoutLog[]>(['member', id, 'workout-logs'], `/api/admin/members/${id}/workout-logs`, [])
export const useStudentStats = (id: string) => useCoachQuery<TrainingStats>(['member', id, 'training-stats'], `/api/admin/members/${id}/training-stats`)
export const useStudentTrainingPlans = (id: string) => useCoachQuery<TrainingPlan[]>(['member', id, 'training-plans'], `/api/admin/members/${id}/training-plans`, [])
export const useStudentNutritionPlans = (id: string) => useCoachQuery<NutritionPlan[]>(['member', id, 'nutrition-plans'], `/api/admin/members/${id}/nutrition-plans`, [])
export const useStudentCardioPlans = (id: string) => useCoachQuery<CardioPlan[]>(['member', id, 'cardio-plans'], `/api/admin/members/${id}/cardio-plans`, [])
export const useStudentFormChecks = (id: string) => useCoachQuery<FormCheck[]>(['member', id, 'form-checks'], `/api/admin/members/${id}/form-checks`, [])
export const useStudentNotes = (id: string) => useCoachQuery<CoachNote[]>(['member', id, 'notes'], `/api/admin/members/${id}/notes`, [])

/** Health data is read only for a student who gave the consent (`consented`); otherwise nothing is asked for. */
export const useStudentRecords = (id: string, consented: boolean) =>
  useCoachQuery<MonthlyRecord[]>(['member', id, 'monthly-records'], consented ? `/api/admin/members/${id}/monthly-records` : null, [])
export const useStudentPhotos = (id: string, consented: boolean) =>
  useCoachQuery<ProgressPhoto[]>(['member', id, 'photos'], consented ? `/api/admin/members/${id}/photos` : null, [])
export const useStudentIntake = (id: string, consented: boolean) =>
  useCoachQuery<Intake[]>(['member', id, 'intake'], consented ? `/api/admin/members/${id}/intake` : null, [])
export const useStudentActivity = (id: string, consented: boolean) =>
  useCoachQuery<Activity[]>(['member', id, 'activity'], consented ? `/api/admin/members/${id}/activity` : null, [])

export const useStudentMessages = (id: string) =>
  useCoachQuery<Message[]>(['member', id, 'messages'], `/api/admin/members/${id}/messages`, [], BADGE_POLL_MS)

export function useSendCoachMessage(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => request<Message>(`/api/admin/members/${id}/messages`, { method: 'POST', body: { body } }),
    onSuccess: (sent) => {
      queryClient.setQueryData<Message[]>(['coach', 'member', id, 'messages'], (old) => [...(old ?? []), sent])
      void queryClient.invalidateQueries({ queryKey: ['coach', 'threads'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'unread'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] })
    },
  })
}

/** The coach's emoji and one-line comment on a workout; both empty takes it back. */
export function useReactToWorkout(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ workoutLogId, reaction, comment }: { workoutLogId: string; reaction: string | null; comment: string | null }) =>
      request<WorkoutLog>(`/api/admin/workout-logs/${workoutLogId}/reaction`, { method: 'PUT', body: { reaction, comment } }),
    onSuccess: (saved) =>
      queryClient.setQueryData<WorkoutLog[]>(['coach', 'member', id, 'workout-logs'], (logs) => logs?.map((log) => (log.id === saved.id ? saved : log))),
  })
}

export function useReplyToFormCheck(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ checkId, reply }: { checkId: string; reply: string }) =>
      request<FormCheck>(`/api/admin/form-checks/${checkId}/reply`, { method: 'POST', body: { reply } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'member', id, 'form-checks'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] })
    },
  })
}

export function useAddNote(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: string) => request<CoachNote>(`/api/admin/members/${id}/notes`, { method: 'POST', body: { body } }),
    onSuccess: (created) => queryClient.setQueryData<CoachNote[]>(['coach', 'member', id, 'notes'], (old) => [created, ...(old ?? [])]),
  })
}

export function useDeleteNote(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (noteId: string) => request<void>(`/api/admin/notes/${noteId}`, { method: 'DELETE' }),
    onSuccess: (_nothing, noteId) =>
      queryClient.setQueryData<CoachNote[]>(['coach', 'member', id, 'notes'], (old) => old?.filter((note) => note.id !== noteId)),
  })
}

/* ---------- inbox ---------- */

export const useThreads = () => useCoachQuery<ConversationSummary[]>(['threads'], '/api/admin/messages/threads', [], BADGE_POLL_MS)
export const useCoachUnread = () => useCoachQuery<UnreadSummary>(['unread'], '/api/admin/messages/unread', undefined, BADGE_POLL_MS)

/* ---------- appointments ---------- */

export const useCoachSlots = () => useCoachQuery<CoachSlot[]>(['appointments'], '/api/admin/appointments', [])

function useSlotChange<T>(run: (request: ReturnType<typeof useApi>, input: T) => Promise<unknown>) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => run(request, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'appointments'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] })
    },
  })
}

export const useOpenSlots = () =>
  useSlotChange((request, input: { startsAt: string[]; durationMinutes: number }) => request('/api/admin/appointments', { method: 'POST', body: input }))
export const useSetMeetingLink = () =>
  useSlotChange((request, input: { id: string; meetingLink: string }) =>
    request(`/api/admin/appointments/${input.id}/link`, { method: 'PUT', body: { meetingLink: input.meetingLink } }),
  )
export const useRemoveSlot = () => useSlotChange((request, id: string) => request(`/api/admin/appointments/${id}`, { method: 'DELETE' }))

/* ---------- weigh-ins, weekly check-ins, analysis (health data: only with the student's consent) ---------- */

export const useStudentMeasurements = (id: string, consented: boolean) =>
  useCoachQuery<Measurement[]>(['member', id, 'measurements'], consented ? `/api/admin/members/${id}/measurements` : null, [])

export function useDeleteMeasurement(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (measurementId: string) => request<void>(`/api/admin/measurements/${measurementId}`, { method: 'DELETE' }),
    onSuccess: (_nothing, measurementId) =>
      queryClient.setQueryData<Measurement[]>(['coach', 'member', id, 'measurements'], (old) => old?.filter((entry) => entry.id !== measurementId)),
  })
}

export const useStudentCheckIns = (id: string) => useCoachQuery<CheckIn[]>(['member', id, 'check-ins'], `/api/admin/members/${id}/check-ins`, [])

export function useReplyToCheckIn(id: string) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ checkInId, reply }: { checkInId: string; reply: string }) =>
      request<CheckIn>(`/api/admin/check-ins/${checkInId}/reply`, { method: 'POST', body: { reply } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'member', id, 'check-ins'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] })
    },
  })
}

export const useStudentAnalysis = (id: string, consented: boolean) =>
  useCoachQuery<BodyAnalysis>(['member', id, 'analysis'], consented ? `/api/admin/members/${id}/analysis` : null)

export const useStudentQuestionnaire = (id: string) =>
  useCoachQuery<Questionnaire>(['member', id, 'questionnaire'], `/api/admin/members/${id}/questionnaire`)

export const useStudentOwnPlans = (id: string) => useCoachQuery<TrainingPlan[]>(['member', id, 'own-plans'], `/api/admin/members/${id}/own-training-plans`, [])

/* ---------- the student's details (website: MemberProfileTab) ---------- */

function useStudentChange<T, R>(id: string, run: (request: ReturnType<typeof useApi>, input: T) => Promise<R>) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => run(request, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'member', id] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] })
    },
  })
}

export const useUpdateStudent = (id: string) =>
  useStudentChange(id, (request, input: UpdateMemberInput) => request<Member>(`/api/admin/members/${id}`, { method: 'PUT', body: input }))
export const useSetStudentPassword = (id: string) =>
  useStudentChange(id, (request, newPassword: string) => request<void>(`/api/admin/members/${id}/password`, { method: 'PUT', body: { newPassword } }))
export const useCompleteRegistration = (id: string) =>
  useStudentChange(id, (request, code: string) => request<Member>(`/api/admin/members/${id}/verification`, { method: 'POST', body: { code } }))
export const useResendCode = (id: string) =>
  useStudentChange(id, (request, _nothing: void) => request<unknown>(`/api/admin/members/${id}/verification-code`, { method: 'POST' }))

export function useDeleteStudent() {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => request<void>(`/api/admin/members/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'attention'] })
    },
  })
}

/* ---------- success stories (website: storyApi, MemberChangesTab) ---------- */

export const useStories = () => useCoachQuery<Story[]>(['stories'], '/api/admin/success-stories', [])

function useStoryChange<T>(run: (request: ReturnType<typeof useApi>, input: T) => Promise<unknown>) {
  const request = useApi()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: T) => run(request, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'stories'] }),
  })
}

export const useCreateStory = () => useStoryChange((request, input: CreateStoryInput) => request('/api/admin/success-stories', { method: 'POST', body: input }))
export const useUpdateStory = () =>
  useStoryChange((request, { id, input }: { id: string; input: UpdateStoryInput }) => request(`/api/admin/success-stories/${id}`, { method: 'PUT', body: input }))
export const useStoryAction = () =>
  useStoryChange((request, { id, action }: { id: string; action: 'send-for-consent' | 'publish' | 'unpublish' }) =>
    request(`/api/admin/success-stories/${id}/${action}`, { method: 'POST' }),
  )
export const useDeleteStory = () => useStoryChange((request, id: string) => request(`/api/admin/success-stories/${id}`, { method: 'DELETE' }))
export const useRemoveStoryPhoto = () => useStoryChange((request, photoId: string) => request(`/api/admin/success-story-photos/${photoId}`, { method: 'DELETE' }))
export const useAddStoryPhoto = () =>
  useStoryChange((request, { id, progressPhotoId, caption }: { id: string; progressPhotoId: string; caption: string }) =>
    request(`/api/admin/success-stories/${id}/photos`, { method: 'POST', body: { progressPhotoId, caption } }),
  )
