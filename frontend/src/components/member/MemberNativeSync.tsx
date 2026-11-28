import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useMyUnreadNotifications } from '@/api/memberNotificationApi'
import { useMemberAuth } from '@/context/MemberAuthContext'
import { setAppBadge } from '@/lib/appBadge'
import { syncSteps } from '@/lib/stepsSync'

/**
 * What the app keeps in step with the member's area while they are signed in: the number on the icon follows the
 * bell, and the phone's step counts go to the log when the app opens or comes back (if the member turned that on).
 * Rendered only in the app; renders nothing.
 */
export function MemberNativeSync() {
  const { session } = useMemberAuth()
  const { data: unread } = useMyUnreadNotifications()
  const queryClient = useQueryClient()
  const token = session?.token

  useEffect(() => {
    if (unread) void setAppBadge(unread.unread)
  }, [unread])

  useEffect(() => {
    if (!token) return
    const sync = () => {
      void syncSteps(token)
        .then((changed) => {
          if (changed) void queryClient.invalidateQueries({ queryKey: ['member-activity'] })
        })
        .catch(() => undefined)
    }
    sync()
    let removed = false
    let remove: (() => void) | undefined
    void import('@capacitor/app')
      .then(({ App }) => App.addListener('resume', sync))
      .then((handle) => {
        if (removed) void handle.remove()
        else remove = () => void handle.remove()
      })
      .catch(() => undefined)
    return () => {
      removed = true
      remove?.()
    }
  }, [token, queryClient])

  return null
}
