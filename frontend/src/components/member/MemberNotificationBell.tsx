import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  useClearNotifications,
  useDeleteNotification,
  useMarkNotificationsRead,
  useMyNotifications,
  useMyUnreadNotifications,
} from '@/api/memberNotificationApi'
import { BellIcon } from '@/components/ui/icons'
import { NotificationPanelHeader } from '@/components/ui/NotificationPanelHeader'
import { SwipeToDelete } from '@/components/ui/SwipeToDelete'

/**
 * The member's notification channel. Their coach's replies arrive here rather than by e-mail, so
 * this is where the member finds out something was answered; the answer itself is behind the
 * link, inside their own area.
 *
 * <p>Unread state is the server's, not this browser's — a member reads on their phone and their
 * laptop, and a count that only one device could clear would be wrong on the other.
 */
export function MemberNotificationBell() {
  const [isOpen, setOpen] = useState(false)
  const { data: badge } = useMyUnreadNotifications()
  const { data: entries, isLoading } = useMyNotifications(isOpen)
  const markRead = useMarkNotificationsRead()
  const remove = useDeleteNotification()
  const clear = useClearNotifications()
  const panelRef = useRef<HTMLDivElement>(null)
  const unread = badge?.unread ?? 0

  const handleToggle = () => {
    const next = !isOpen
    setOpen(next)
    // Opening it is reading it; the list is still fetched so the member sees what it was.
    if (next && unread > 0) {
      markRead.mutate()
    }
  }

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const onClick = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={unread > 0 ? `Bildirimler (${unread} yeni)` : 'Bildirimler'}
        aria-expanded={isOpen}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface/70 text-text-secondary transition-colors hover:border-white/25 hover:text-text-primary sm:h-9 sm:w-9"
      >
        <BellIcon className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-xs font-bold leading-none text-canvas">
            {unread > 99 ? '99+' : unread}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div className="pop-in glass-menu z-50 overflow-hidden rounded-3xl max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(var(--safe-area-inset-top,env(safe-area-inset-top))+4.75rem)] sm:absolute sm:right-0 sm:top-11 sm:w-[min(20rem,calc(100vw-2rem))]">
          <NotificationPanelHeader count={entries?.length ?? 0} onClear={() => clear.mutate()} />
          {isLoading ? (
            <p className="px-4 py-6 text-center text-xs text-text-muted">Yükleniyor…</p>
          ) : !entries || entries.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs italic text-text-muted">Henüz bildirim yok.</p>
          ) : (
            <ul className="max-h-[20rem] divide-y divide-border overflow-y-auto">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <SwipeToDelete label="Bildirimi sil" onDelete={() => remove.mutate(entry.id)}>
                    <Link
                      to={entry.linkPath}
                      onClick={() => setOpen(false)}
                      className="block py-3 pl-4 pr-10 transition-colors hover:bg-surface-elevated"
                    >
                      <p className="text-sm text-text-primary">{entry.title}</p>
                      <p className="mt-0.5 text-xs text-text-muted">{relativeTime(entry.createdAt)}</p>
                    </Link>
                  </SwipeToDelete>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}

/** Coarse on purpose: "2 saat önce" is what matters, not the minute. */
function relativeTime(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (!Number.isFinite(minutes)) return ''
  if (minutes < 1) return 'şimdi'
  if (minutes < 60) return `${minutes} dk önce`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} saat önce`
  const days = Math.round(hours / 24)
  return days === 1 ? 'dün' : `${days} gün önce`
}
