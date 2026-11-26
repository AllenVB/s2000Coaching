import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { useCoachActivity } from '@/api/coachActivityApi'
import { BellIcon } from '@/components/ui/icons'
import { NotificationPanelHeader } from '@/components/ui/NotificationPanelHeader'
import { SwipeToDelete } from '@/components/ui/SwipeToDelete'
import { readStoredValue, writeStoredValue } from '@/lib/storage'
import type { CoachActivity } from '@/types/coachActivity'
import type { SetLog } from '@/types/training'

const LAST_SEEN_KEY = 's2000.coachActivitySeenAt'
/** Entries the coach swiped out of the bell on this device; capped, newest kept. */
const HIDDEN_KEY = 's2000.coachActivityHidden'
const HIDDEN_LIMIT = 300

function readHidden(): string[] {
  try {
    const parsed: unknown = JSON.parse(readStoredValue(localStorage, HIDDEN_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * The bell in the management header: what members have entered, newest first, with a count of
 * what arrived since the coach last opened it.
 *
 * <p>"Last opened" lives in this browser rather than on the server, so the count is per-device
 * and glancing at the panel costs no write. The trade-off is deliberate: signing in on a second
 * device shows everything as new once, which is better than a counter the coach cannot clear.
 */
export function CoachActivityBell() {
  const { data: activity } = useCoachActivity(25)
  const [isOpen, setOpen] = useState(false)
  const [seenAt, setSeenAt] = useState(() => readStoredValue(localStorage, LAST_SEEN_KEY) ?? '')
  const panelRef = useRef<HTMLDivElement>(null)

  // Swiping an entry away only takes it out of this bell: the workout it points to is the member's record and stays.
  const [hidden, setHidden] = useState<string[]>(readHidden)
  const hide = (ids: string[]) => {
    const next = [...hidden, ...ids.filter((id) => !hidden.includes(id))].slice(-HIDDEN_LIMIT)
    setHidden(next)
    writeStoredValue(localStorage, HIDDEN_KEY, JSON.stringify(next))
  }
  const entries = useMemo(() => (activity ?? []).filter((entry) => !hidden.includes(entry.id)), [activity, hidden])
  const unread = useMemo(
    () => (seenAt ? entries.filter((entry) => entry.recordedAt > seenAt).length : entries.length),
    [entries, seenAt],
  )

  // Opening the panel is the act of reading it: the newest entry's own timestamp is stored, not
  // "now", so an entry that lands while the panel is open still counts as unread afterwards.
  const handleOpen = () => {
    const next = !isOpen
    setOpen(next)
    if (next && entries.length > 0) {
      const newest = entries[0]!.recordedAt
      writeStoredValue(localStorage, LAST_SEEN_KEY, newest)
      setSeenAt(newest)
    }
  }

  // A click anywhere else, or Escape, closes it — it sits over the page.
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
        onClick={handleOpen}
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
        <div className="pop-in glass-menu z-50 overflow-hidden rounded-3xl max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(var(--safe-area-inset-top,env(safe-area-inset-top))+4.75rem)] sm:absolute sm:right-0 sm:top-11 sm:w-[min(22rem,calc(100vw-2rem))]">
          <NotificationPanelHeader
            title="Son Girilenler"
            subtitle="Üyelerin kaydettiği antrenmanlar"
            count={entries.length}
            onClear={() => hide(entries.map((entry) => entry.id))}
          />
          {entries.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs italic text-text-muted">
              Henüz kayıt yok.
            </p>
          ) : (
            <ul className="max-h-[22rem] divide-y divide-border overflow-y-auto">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <SwipeToDelete label="Bildirimi kaldır" onDelete={() => hide([entry.id])}>
                    <ActivityRow entry={entry} onNavigate={() => setOpen(false)} />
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

function ActivityRow({ entry, onNavigate }: { entry: CoachActivity; onNavigate: () => void }) {
  return (
    <Link
      to={`/yonetim/ogrenciler/${entry.memberId}/antrenmanlar`}
      onClick={onNavigate}
      className="block py-3 pl-4 pr-10 transition-colors hover:bg-surface-elevated"
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-semibold text-text-primary">{entry.memberName}</span>
        <span className="shrink-0 text-xs text-text-muted">{relativeTime(entry.recordedAt)}</span>
      </div>
      <p className="mt-0.5 truncate text-xs text-text-secondary">
        {entry.dayName} · {entry.sets.length} set
      </p>
      <p className="mt-1 truncate text-xs text-text-muted">{summariseSets(entry.sets)}</p>
    </Link>
  )
}

/** "Göğüs 3×10×80 kg · Omuz 3×12×20 kg", cut to what fits one line. */
function summariseSets(sets: SetLog[]): string {
  if (sets.length === 0) {
    return 'Set girilmemiş'
  }
  const byExercise = new Map<string, SetLog[]>()
  for (const set of sets) {
    const name = set.exerciseName || 'Hareket'
    const list = byExercise.get(name)
    if (list) list.push(set)
    else byExercise.set(name, [set])
  }
  return [...byExercise.entries()]
    .map(([name, rows]) => {
      const heaviest = rows.reduce(
        (top, row) => ((row.weightKg ?? 0) > (top.weightKg ?? 0) ? row : top),
        rows[0]!,
      )
      const load = heaviest.weightKg === null ? 'vücut ağırlığı' : `${heaviest.weightKg} kg`
      return `${name} ${rows.length}×${heaviest.reps}×${load}`
    })
    .join(' · ')
}

/** Coarse on purpose: the exact minute does not matter, "2 saat önce" does. */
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
