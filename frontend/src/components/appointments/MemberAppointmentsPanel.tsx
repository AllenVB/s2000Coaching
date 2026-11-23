import { useState } from 'react'

import { byDay, dayLabel, isWebLink, timeLabel, useBookSlot, useCancelBooking, useMyAppointments } from '@/api/appointmentsApi'
import { AddToCalendarButton } from '@/components/appointments/AddToCalendarButton'

/**
 * "Randevu": a call with the coach. The student sees their upcoming booking (and where they meet, once the coach
 * adds it) or the times the coach opened, and takes one with a tap. One upcoming booking at a time.
 */
export function MemberAppointmentsPanel() {
  const { data, isLoading, isError, error } = useMyAppointments()
  const book = useBookSlot()
  const cancel = useCancelBooking()
  // Read once: "is it still ahead?" does not need to change while the page is open.
  const [now] = useState(() => Date.now())

  if (isLoading) return <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
  if (isError) return <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">Yüklenemedi: {error.message}</p>
  if (!data) return null

  const upcoming = data.mine.find((booking) => new Date(booking.startsAt).getTime() > now - booking.durationMinutes * 60_000)
  const mutationError = book.error?.message ?? cancel.error?.message

  return (
    <div className="space-y-4">
      {upcoming ? (
        <section aria-label="Randevun" className="rounded-2xl border border-primary/40 bg-primary/5 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Randevun</p>
          <p className="mt-1 text-lg font-bold text-text-primary">
            {dayLabel(upcoming.startsAt)} · {timeLabel(upcoming.startsAt)}
          </p>
          <p className="text-xs text-text-muted">{upcoming.durationMinutes} dakika</p>
          <div className="mt-3 text-sm">
            {isWebLink(upcoming.meetingLink) ? (
              <a
                href={upcoming.meetingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-xs font-semibold uppercase tracking-wide text-canvas"
              >
                Görüşmeye katıl
              </a>
            ) : upcoming.meetingLink ? (
              <p className="text-text-primary">{upcoming.meetingLink}</p>
            ) : (
              <p className="text-text-secondary">Koçun görüşme bağlantısını ekleyince sana bildirim gelecek.</p>
            )}
          </div>
          <div className="mt-3">
            <AddToCalendarButton booking={upcoming} />
          </div>
          {new Date(upcoming.startsAt).getTime() > now ? (
            <button
              type="button"
              disabled={cancel.isPending}
              onClick={() => {
                if (window.confirm('Randevunu iptal etmek istiyor musun? Saat başkalarına açılır.')) cancel.mutate(upcoming.id)
              }}
              className="mt-3 min-h-10 text-xs font-semibold uppercase tracking-wide text-text-secondary hover:text-error disabled:opacity-50"
            >
              Randevuyu iptal et
            </button>
          ) : null}
        </section>
      ) : null}

      {mutationError ? <p className="text-xs text-error">{mutationError}</p> : null}

      {!upcoming ? (
        <section aria-label="Boş saatler" className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">Koçunla görüşme</h2>
          {data.open.length === 0 ? (
            <p className="mt-2 text-sm text-text-secondary">
              Şu an boş saat yok. Koçun yeni saat açınca burada görünür; acelen varsa Mesaj sekmesinden yaz.
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-text-secondary">Sana uyan saate dokun; koçun görüşme bağlantısını ekleyince bildirim gelir.</p>
              <div className="mt-4 space-y-4">
                {byDay(data.open).map((group) => (
                  <div key={group.day}>
                    <p className="text-sm font-semibold text-text-primary">{group.day}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {group.slots.map((slot) => (
                        <li key={slot.id}>
                          <button
                            type="button"
                            disabled={book.isPending}
                            aria-label={`${group.day} ${timeLabel(slot.startsAt)} randevusunu al`}
                            onClick={() => book.mutate(slot.id)}
                            className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold text-text-primary transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-50"
                          >
                            {timeLabel(slot.startsAt)}
                            <span className="ml-1 text-xs font-normal text-text-muted">{slot.durationMinutes} dk</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  )
}
