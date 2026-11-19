import { useState } from 'react'
import { Link } from 'react-router-dom'

import {
  byDay,
  isWebLink,
  slotTimes,
  timeLabel,
  useAppointments,
  useOpenSlots,
  useRemoveSlot,
  useSetMeetingLink,
  type CoachSlot,
} from '@/api/appointmentsApi'
import { localDate } from '@/api/scheduledMessagesApi'
import { Button } from '@/components/ui/Button'
import { inputClasses } from '@/components/ui/FormField'
import { PageHeading } from '@/components/ui/PageHeading'
import { useSignOutOn401 } from '@/hooks/useAdminSession'

const DURATIONS = [15, 20, 30, 45, 60]

/**
 * "Randevular": the coach opens times (a day, a window and how long each call is), students book them from their
 * Mesajlar page, and the coach writes where they meet. The student is notified when the place is set or the coach
 * cancels; a booking with no place yet also shows in Dikkat.
 */
export function AdminAppointmentsPage() {
  const { data: slots, isLoading, error } = useAppointments()
  useSignOutOn401(error)

  return (
    <>
      <PageHeading
        title="Randevular"
        description="Görüşme saatlerini aç; öğrenciler Mesajlar → Randevu'dan seçer. Alınan saate görüşme bağlantısını ekle."
        action={
          <Link to="/yonetim/mesajlar" className="inline-flex min-h-10 items-center text-xs font-semibold uppercase tracking-wide text-primary hover:underline">
            ← Mesajlar
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <OpenSlotsForm />
        <section aria-label="Yaklaşan randevular" className="min-w-0 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Yaklaşan</h2>
          {isLoading ? <div className="mt-3 h-24 animate-pulse rounded-xl bg-surface-elevated" /> : null}
          {error ? <p className="mt-3 text-sm text-error">Yüklenemedi: {error.message}</p> : null}
          {slots && slots.length === 0 ? <p className="mt-3 text-sm text-text-muted">Açık saat yok. Soldan bir gün ve saat aralığı seçip aç.</p> : null}
          <div className="mt-3 space-y-5">
            {byDay(slots ?? []).map((group) => (
              <div key={group.day}>
                <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">{group.day}</p>
                <ul className="mt-2 space-y-2">
                  {group.slots.map((slot) => (
                    <SlotRow key={slot.id} slot={slot} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

function OpenSlotsForm() {
  const open = useOpenSlots()
  const [date, setDate] = useState(() => localDate(new Date(Date.now() + 86_400_000)))
  const [from, setFrom] = useState('10:00')
  const [to, setTo] = useState('12:00')
  const [duration, setDuration] = useState(30)
  const times = slotTimes(date, from, to, duration)

  return (
    <section aria-label="Saat aç" className="h-fit rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Saat aç</h2>
      <div className="mt-3 space-y-3">
        <label className="block text-xs font-semibold text-text-secondary">
          Gün
          <input type="date" value={date} min={localDate(new Date())} onChange={(event) => setDate(event.target.value)} className={`${inputClasses} mt-1`} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-text-secondary">
            Başlangıç
            <input type="time" value={from} onChange={(event) => setFrom(event.target.value)} className={`${inputClasses} mt-1`} />
          </label>
          <label className="block text-xs font-semibold text-text-secondary">
            Bitiş
            <input type="time" value={to} onChange={(event) => setTo(event.target.value)} className={`${inputClasses} mt-1`} />
          </label>
        </div>
        <label className="block text-xs font-semibold text-text-secondary">
          Görüşme süresi
          <select value={duration} onChange={(event) => setDuration(Number(event.target.value))} className={`${inputClasses} mt-1`}>
            {DURATIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} dakika
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-text-muted">
          {times.length === 0
            ? 'Bu aralığa hiç görüşme sığmıyor.'
            : `${times.length} saat açılacak: ${times.map(timeLabel).join(', ')}`}
        </p>
        <Button
          type="button"
          size="sm"
          disabled={times.length === 0 || open.isPending}
          onClick={() => open.mutate({ startsAt: times, durationMinutes: duration })}
        >
          {open.isPending ? 'Açılıyor…' : 'Saatleri aç'}
        </Button>
        {open.isSuccess ? (
          <p role="status" className="text-xs text-success">
            {open.data.length === 0 ? 'Bu saatler zaten açıktı.' : `${open.data.length} saat açıldı.`}
          </p>
        ) : null}
        {open.isError ? <p className="text-xs text-error">{open.error.message}</p> : null}
      </div>
    </section>
  )
}

function SlotRow({ slot }: { slot: CoachSlot }) {
  const setLink = useSetMeetingLink()
  const remove = useRemoveSlot()
  const [link, setLinkValue] = useState(slot.meetingLink ?? '')
  const [now] = useState(() => Date.now())
  const past = new Date(slot.startsAt).getTime() < now

  return (
    <li className={`rounded-xl border p-3 ${slot.memberId ? 'border-primary/40 bg-primary/5' : 'border-border'} ${past ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">
          <span className="font-bold text-text-primary">{timeLabel(slot.startsAt)}</span>
          <span className="text-text-muted"> · {slot.durationMinutes} dk · </span>
          {slot.memberId ? (
            <Link to={`/yonetim/ogrenciler/${slot.memberId}`} className="font-semibold text-primary hover:underline">
              {slot.memberName}
            </Link>
          ) : (
            <span className="text-text-secondary">Boş</span>
          )}
        </p>
        <button
          type="button"
          disabled={remove.isPending}
          aria-label={`${timeLabel(slot.startsAt)} saatini sil`}
          onClick={() => {
            const question = slot.memberId
              ? `${slot.memberName} bu saati aldı. Silersen ona iptal bildirimi gider. Silinsin mi?`
              : 'Bu boş saat silinsin mi?'
            if (window.confirm(question)) remove.mutate(slot.id)
          }}
          className="min-h-9 rounded-full border border-border px-3 text-xs font-semibold text-text-secondary hover:text-error disabled:opacity-50"
        >
          Sil
        </button>
      </div>
      {slot.memberId ? (
        <form
          className="mt-2 flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            setLink.mutate({ id: slot.id, meetingLink: link })
          }}
        >
          <input
            value={link}
            onChange={(event) => setLinkValue(event.target.value)}
            maxLength={300}
            placeholder="https://meet.google.com/… ya da &quot;WhatsApp'tan arayacağım&quot;"
            aria-label={`${timeLabel(slot.startsAt)} görüşme bağlantısı`}
            className={`${inputClasses} min-w-0 flex-1`}
          />
          <Button type="submit" size="sm" variant="secondary" disabled={setLink.isPending || link.trim() === (slot.meetingLink ?? '')}>
            {setLink.isPending ? 'Kaydediliyor…' : slot.meetingLink ? 'Güncelle' : 'Kaydet ve bildir'}
          </Button>
          {!slot.meetingLink ? <span className="w-full text-xs text-warning">Bağlantı eklenmedi; öğrenci bekliyor.</span> : null}
          {slot.meetingLink && isWebLink(slot.meetingLink) ? (
            <a href={slot.meetingLink} target="_blank" rel="noopener noreferrer" className="w-full truncate text-xs text-primary hover:underline">
              {slot.meetingLink}
            </a>
          ) : null}
          {setLink.isError ? <span className="w-full text-xs text-error">{setLink.error.message}</span> : null}
        </form>
      ) : null}
      {remove.isError ? <p className="mt-1 text-xs text-error">{remove.error.message}</p> : null}
    </li>
  )
}
