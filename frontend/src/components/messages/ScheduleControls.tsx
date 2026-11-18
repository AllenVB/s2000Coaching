import { useState } from 'react'

import { localDate, tomorrowAtEight, type ThreadSchedule } from '@/api/scheduledMessagesApi'
import { inputClasses } from '@/components/ui/FormField'
import { formatDateTime } from '@/lib/date'

/** The thread's messages still waiting to go out, each with "İptal". */
export function ScheduledList({ schedule }: { schedule: ThreadSchedule }) {
  if (schedule.pending.length === 0) return null
  return (
    <section aria-label="Zamanlanmış mesajlar" className="space-y-1.5 rounded-xl border border-dashed border-border p-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Zamanlanmış</p>
      <ul className="space-y-1.5">
        {schedule.pending.map((message) => (
          <li key={message.id} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-primary">⏰ {formatDateTime(message.sendAt)}</span>
              <span className="line-clamp-2 text-text-secondary">{message.body}</span>
            </span>
            <button
              type="button"
              disabled={schedule.busy}
              onClick={() => schedule.cancel(message.id)}
              aria-label={`${formatDateTime(message.sendAt)} mesajını iptal et`}
              className="min-h-9 shrink-0 rounded-full border border-border px-3 text-xs font-semibold text-text-secondary hover:text-error disabled:opacity-50"
            >
              İptal
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * "⏰ Zamanla": sends the text being written later instead of now. Opens a time picker set to tomorrow 08:00 (the
 * coach's own clock); the message goes out within a minute of that time, with the usual notification.
 */
export function ScheduleButton({ schedule, body, onScheduled }: { schedule: ThreadSchedule; body: string; onScheduled: () => void }) {
  const [open, setOpen] = useState(false)
  const [when, setWhen] = useState(tomorrowAtEight)
  const text = body.trim()

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setWhen(tomorrowAtEight())
          setOpen(true)
        }}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-text-secondary hover:text-text-primary"
      >
        ⏰ Zamanla
      </button>
    )
  }
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-border p-2">
      <label className="text-xs font-semibold text-text-secondary" htmlFor="schedule-at">
        Gönderim zamanı
      </label>
      <input
        id="schedule-at"
        type="datetime-local"
        value={when}
        min={`${localDate(new Date())}T00:00`}
        onChange={(event) => setWhen(event.target.value)}
        className={`${inputClasses} w-auto`}
      />
      <button
        type="button"
        disabled={text.length === 0 || !when || schedule.busy}
        onClick={() =>
          void schedule
            .schedule(text, new Date(when).toISOString())
            .then(() => {
              setOpen(false)
              onScheduled()
            })
            .catch(() => undefined)
        }
        className="min-h-10 rounded-full bg-primary px-4 text-xs font-semibold uppercase tracking-wide text-canvas disabled:opacity-50"
      >
        Zamanla
      </button>
      <button type="button" onClick={() => setOpen(false)} className="min-h-10 px-2 text-xs font-semibold text-text-secondary">
        Vazgeç
      </button>
      {text.length === 0 ? <span className="w-full text-xs text-text-muted">Önce mesajı yaz.</span> : null}
      {schedule.error ? <span className="w-full text-xs text-error">{schedule.error}</span> : null}
    </div>
  )
}
