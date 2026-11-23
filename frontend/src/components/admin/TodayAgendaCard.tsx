import { useState } from 'react'
import { Link } from 'react-router-dom'

import { isWebLink, timeLabel, useAppointments } from '@/api/appointmentsApi'
import { useScheduledMessages } from '@/api/scheduledMessagesApi'

function sameDay(iso: string, day: Date): boolean {
  const date = new Date(iso)
  return date.getFullYear() === day.getFullYear() && date.getMonth() === day.getMonth() && date.getDate() === day.getDate()
}

/**
 * "Bugün": the day's calls (time, student, whether the place to meet is set) and the scheduled messages still going
 * out today. Only on a day that has any.
 */
export function TodayAgendaCard() {
  const { data: slots } = useAppointments()
  const { data: scheduled } = useScheduledMessages()
  const [today] = useState(() => new Date())
  const [now] = useState(() => Date.now())

  const calls = (slots ?? []).filter((slot) => slot.memberId && sameDay(slot.startsAt, today))
  const messages = (scheduled ?? []).filter((message) => sameDay(message.sendAt, today))
  if (calls.length === 0 && messages.length === 0) return null

  return (
    <section aria-label="Bugün" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Bugün</h2>
        <Link to="/yonetim/randevular" className="inline-flex min-h-10 items-center text-xs font-semibold text-primary hover:underline">
          Randevular →
        </Link>
      </div>
      {calls.length > 0 ? (
        <ul className="space-y-2">
          {calls.map((slot) => {
            const over = new Date(slot.startsAt).getTime() + slot.durationMinutes * 60_000 < now
            return (
              <li key={slot.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-elevated px-3 py-2 ${over ? 'opacity-60' : ''}`}>
                <span className="text-sm">
                  <span className="font-bold text-text-primary">{timeLabel(slot.startsAt)}</span>
                  <span className="text-text-muted"> · {slot.durationMinutes} dk · </span>
                  <Link to={`/yonetim/ogrenciler/${slot.memberId}`} className="font-semibold text-text-primary hover:text-primary">
                    {slot.memberName}
                  </Link>
                </span>
                {slot.meetingLink ? (
                  isWebLink(slot.meetingLink) ? (
                    <a href={slot.meetingLink} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-primary hover:underline">
                      Görüşmeye katıl
                    </a>
                  ) : (
                    <span className="text-xs text-text-secondary">{slot.meetingLink}</span>
                  )
                ) : (
                  <Link to="/yonetim/randevular" className="text-xs font-semibold text-warning hover:underline">
                    Bağlantı ekle
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
      {messages.length > 0 ? (
        <p className="mt-3 text-xs text-text-secondary">
          Bugün {messages.length} zamanlanmış mesaj gidecek
          {' · '}
          {messages.map((message) => `${timeLabel(message.sendAt)} ${message.memberName}`).slice(0, 3).join(', ')}
          {messages.length > 3 ? '…' : ''}
        </p>
      ) : null}
    </section>
  )
}
