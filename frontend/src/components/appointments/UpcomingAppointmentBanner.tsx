import { useState } from 'react'
import { Link } from 'react-router-dom'

import { dayLabel, isWebLink, timeLabel, useMyAppointments } from '@/api/appointmentsApi'
import { AddToCalendarButton } from '@/components/appointments/AddToCalendarButton'

const SOON_MS = 48 * 60 * 60 * 1000

/** "Bugün", "Yarın", or the weekday and date. */
function relativeDay(start: Date, today: Date): string {
  const days = Math.round(
    (new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime() -
      new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
      86_400_000,
  )
  if (days === 0) return 'Bugün'
  if (days === 1) return 'Yarın'
  return dayLabel(start.toISOString())
}

/**
 * At the top of Planlarım when a call with the coach is within two days (or under way): when, and the way in. Says
 * nothing otherwise; booking stays in Mesajlar → Randevu.
 */
export function UpcomingAppointmentBanner() {
  const { data } = useMyAppointments()
  // Read once: whether a call is "soon" does not need to change while the page is open.
  const [now] = useState(() => Date.now())
  const booking = data?.mine.find((mine) => {
    const start = new Date(mine.startsAt).getTime()
    return start + mine.durationMinutes * 60_000 > now && start - now < SOON_MS
  })
  if (!booking) return null

  const start = new Date(booking.startsAt)
  const startsIn = start.getTime() - now
  const when = startsIn <= 0 ? 'Şu an' : `${relativeDay(start, new Date(now))} · ${timeLabel(booking.startsAt)}`
  return (
    <section aria-label="Yaklaşan randevu" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/40 bg-primary/5 px-5 py-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Koçunla görüşmen</p>
        <p className="mt-0.5 text-sm font-bold text-text-primary">{when}</p>
        {!booking.meetingLink ? (
          <p className="text-xs text-text-secondary">Bağlantı eklenince bildirim gelecek.</p>
        ) : !isWebLink(booking.meetingLink) ? (
          <p className="text-xs text-text-secondary">{booking.meetingLink}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isWebLink(booking.meetingLink) ? (
          <a
            href={booking.meetingLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-xs font-semibold uppercase tracking-wide text-canvas"
          >
            Görüşmeye katıl
          </a>
        ) : null}
        <AddToCalendarButton booking={booking} />
        <Link to="/uye/mesajlar?sekme=randevu" className="inline-flex min-h-10 items-center px-1 text-xs font-semibold text-text-secondary hover:text-text-primary">
          Ayrıntı
        </Link>
      </div>
    </section>
  )
}
