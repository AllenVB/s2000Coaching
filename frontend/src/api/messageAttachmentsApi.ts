import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

import { useAdminAuth } from '@/context/AdminAuthContext'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { adminHeaders } from '@/lib/adminSession'
import { apiFetchObjectUrl, apiUpload } from '@/lib/api'
import { memberHeaders } from '@/lib/memberSession'
import type { Message } from '@/types/message'

/** What a thread needs to send and show photos and voice messages; one per side (student, coach). */
export interface ThreadAttachments {
  send: (file: Blob, kind: 'IMAGE' | 'AUDIO', options?: { durationSeconds?: number; caption?: string; fileName?: string }) => Promise<void>
  /** An object URL for the message's file; the caller revokes it. */
  objectUrl: (messageId: string) => Promise<string>
  sending: boolean
  error: string | null
}

function useAttachments(uploadPath: string, filePath: (messageId: string) => string, headers: Record<string, string>, refresh: () => void): ThreadAttachments {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const send = useCallback<ThreadAttachments['send']>(
    async (file, kind, options = {}) => {
      setSending(true)
      setError(null)
      try {
        const form = new FormData()
        form.append('file', file, options.fileName ?? (kind === 'AUDIO' ? 'ses' : 'foto'))
        form.append('kind', kind)
        if (options.durationSeconds != null) form.append('durationSeconds', String(Math.round(options.durationSeconds)))
        if (options.caption) form.append('caption', options.caption)
        await apiUpload<Message>(uploadPath, form, headers)
        refresh()
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Gönderilemedi.')
        throw failure
      } finally {
        setSending(false)
      }
    },
    [uploadPath, headers, refresh],
  )
  const objectUrl = useCallback((messageId: string) => apiFetchObjectUrl(filePath(messageId), headers), [filePath, headers])
  return { send, objectUrl, sending, error }
}

export function useMemberAttachments(): ThreadAttachments {
  const { session } = useMemberAuth()
  const queryClient = useQueryClient()
  const headers = session ? memberHeaders(session.token) : {}
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: ['member-messages'] }), [queryClient])
  return useAttachments('/api/member/messages/attachments', memberFilePath, headers, refresh)
}

export function useCoachAttachments(memberId: string): ThreadAttachments {
  const { token } = useAdminAuth()
  const queryClient = useQueryClient()
  const headers = token ? adminHeaders(token) : {}
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['admin-member-messages', memberId] })
    void queryClient.invalidateQueries({ queryKey: ['admin-message-threads'] })
  }, [queryClient, memberId])
  return useAttachments(`/api/admin/members/${memberId}/messages/attachments`, coachFilePath, headers, refresh)
}

const memberFilePath = (messageId: string) => `/api/member/messages/${messageId}/attachment`
const coachFilePath = (messageId: string) => `/api/admin/messages/${messageId}/attachment`
