import { useState } from 'react'

import { isWebLink, type MyBooking } from '@/api/appointmentsApi'
import { calendarFile } from '@/lib/ics'
import { saveFile } from '@/lib/pdf/savePdf'

/**
 * "Takvime ekle": the booking as a calendar file, with an alarm half an hour before. On a phone the share sheet offers
 * the calendar; on a computer the file downloads and opens in the calendar app.
 */
export function AddToCalendarButton({ booking }: { booking: MyBooking }) {
  const [failed, setFailed] = useState(false)
  const add = async () => {
    setFailed(false)
    const start = new Date(booking.startsAt)
    const place = booking.meetingLink?.trim() || undefined
    const text = calendarFile({
      uid: `${booking.id}@s2000coaching.me`,
      start,
      durationMinutes: booking.durationMinutes,
      title: 'Koçunla görüşme',
      description: place ? (isWebLink(place) ? `Görüşme bağlantısı: ${place}` : place) : 'Görüşme bağlantısı uygulamada, Mesajlar → Randevu.',
      location: place,
      alarmMinutesBefore: 30,
    })
    // The file name in the member's own time: randevu-202611231631.ics for a call at 16:31.
    const pad = (value: number) => String(value).padStart(2, '0')
    const stamp = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}${pad(start.getHours())}${pad(start.getMinutes())}`
    try {
      await saveFile(new Blob([text], { type: 'text/calendar' }), `randevu-${stamp}.ics`, 'text/calendar')
    } catch {
      setFailed(true)
    }
  }
  return (
    <>
      <button
        type="button"
        onClick={() => void add()}
        className="inline-flex min-h-10 items-center rounded-full border border-border px-4 text-xs font-semibold uppercase tracking-wide text-text-primary transition-colors hover:border-primary/60"
      >
        Takvime ekle
      </button>
      {failed ? <span className="text-xs text-error">Takvim dosyası oluşturulamadı.</span> : null}
    </>
  )
}
