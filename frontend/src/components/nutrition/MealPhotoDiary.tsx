import { useRef, useState } from 'react'

import type { MealPhotoSource } from '@/api/mealPhotoApi'
import { useAuthedImage } from '@/api/weeklyNutritionApi'
import { ImageLightbox } from '@/components/member/PhotoLightbox'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { inputClasses } from '@/components/ui/FormField'
import { CameraIcon, TrashIcon } from '@/components/ui/icons'
import { formatDate, todayIso } from '@/lib/date'
import { shrinkImage } from '@/lib/shrinkImage'
import { addDays } from '@/lib/weeklyNutrition'
import {
  groupByDay,
  MEAL_PHOTO_DAYS_BACK,
  MEAL_PHOTO_RETENTION_DAYS,
  MEAL_SLOTS,
  slotForHour,
  slotLabel,
  type MealPhoto,
  type MealSlot,
} from '@/types/mealPhoto'

/** How many days with photos are listed before "Daha eski günler". */
const DAYS_SHOWN = 7
/** Mirrors `app.photos.max-size-bytes`, checked after shrinking; the server enforces it. */
const MAX_BYTES = 8 * 1024 * 1024

/** "Bugün", "Dün" or the date: how a day reads at a glance. */
function dayName(day: string, today: string): string {
  if (day === today) return 'Bugün'
  if (day === addDays(today, -1)) return 'Dün'
  return formatDate(day)
}

/**
 * The meal diary: the member photographs what they ate (pick the meal, take the photo, done) and both they and the
 * coach look back through it a day at a time. With a source that cannot add (the coach's) only the days are shown.
 * `view` keeps the camera ("entry") and the days so far ("history") apart on Planlarım; the coach sees both.
 */
export function MealPhotoDiary({ source, view = 'both' }: { source: MealPhotoSource; view?: 'entry' | 'history' | 'both' }) {
  const photos = source.photos ?? []
  const today = todayIso()
  const [shown, setShown] = useState(DAYS_SHOWN)
  const [opened, setOpened] = useState<MealPhoto | null>(null)
  const [deleting, setDeleting] = useState<MealPhoto | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const days = groupByDay(photos)

  const confirmDelete = async () => {
    if (!deleting) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await source.remove(deleting.id)
      setDeleting(null)
      setOpened(null)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Silinemedi.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      {source.upload && view !== 'history' ? <MealCapture upload={source.upload} photos={photos} today={today} /> : null}
      {view === 'entry' ? null : (
        <>

      {source.isLoading ? <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" /> : null}
      {source.error ? (
        <p role="alert" className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
          Öğün fotoğrafları yüklenemedi: {source.error.message}
        </p>
      ) : null}
      {!source.isLoading && !source.error && days.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-5 text-sm italic text-text-muted">
          {source.upload
            ? 'Henüz öğün fotoğrafı yok. Bir sonraki öğününde fotoğrafını çek; koçun neler yediğini görsün.'
            : 'Öğrenci henüz öğün fotoğrafı eklemedi.'}
        </p>
      ) : null}

      {days.slice(0, shown).map(({ day, photos: dayPhotos }) => (
        <section key={day} className="rounded-2xl border border-border bg-surface p-4">
          <h3 className="mb-3 flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold text-text-primary">{dayName(day, today)}</span>
            <span className="text-xs text-text-muted">{dayPhotos.length} öğün</span>
          </h3>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {dayPhotos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => setOpened(photo)}
                  aria-label={`${slotLabel(photo.slot)} fotoğrafını büyüt`}
                  className="block w-full text-left"
                >
                  <MealThumb photo={photo} source={source} />
                  <span className="mt-1 block truncate text-xs font-semibold text-text-secondary">{slotLabel(photo.slot)}</span>
                  {photo.note ? <span className="block truncate text-xs text-text-muted">{photo.note}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {days.length > shown ? (
        <button
          type="button"
          onClick={() => setShown((count) => count + DAYS_SHOWN)}
          className="flex min-h-11 w-full items-center justify-center rounded-xl border border-dashed border-border-strong text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary hover:text-primary"
        >
          Daha eski günler
        </button>
      ) : null}

        </>
      )}

      {opened ? (
        <MealViewer
          photo={opened}
          source={source}
          caption={`${dayName(opened.eatenOn, today)} · ${slotLabel(opened.slot)}${opened.note ? ` · ${opened.note}` : ''}`}
          onClose={() => setOpened(null)}
          onDelete={() => {
            // The question sits under the full-screen photo otherwise.
            setDeleteError(null)
            setDeleting(opened)
            setOpened(null)
          }}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title="Fotoğrafı Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={isDeleting}
          error={deleteError}
          description={`${dayName(deleting.eatenOn, today)} · ${slotLabel(deleting.slot)} fotoğrafını silmek istediğine emin misin?`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  )
}

/** Pick the day and the meal, then one tap opens the camera (or the gallery); the photo goes up as soon as it is chosen. */
function MealCapture({
  upload,
  photos,
  today,
}: {
  upload: NonNullable<MealPhotoSource['upload']>
  photos: MealPhoto[]
  today: string
}) {
  const earliest = addDays(today, -MEAL_PHOTO_DAYS_BACK)
  const [day, setDay] = useState(today)
  const [slot, setSlot] = useState<MealSlot>(() => slotForHour(new Date().getHours()))
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const countToday = photos.filter((photo) => photo.eatenOn === day).length

  const send = async (picker: HTMLInputElement) => {
    const file = picker.files?.[0]
    // Emptied at once, so picking the same photo again still counts as a change.
    picker.value = ''
    if (!file) return
    setError(null)
    setDone(null)
    setBusy(true)
    try {
      const small = await shrinkImage(file)
      if (small.size > MAX_BYTES) {
        setError('Fotoğraf çok büyük (en fazla 8 MB).')
        return
      }
      await upload({ file: small, eatenOn: day, slot, note })
      setNote('')
      setDone(`${slotLabel(slot)} eklendi.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Fotoğraf gönderilemedi.')
    } finally {
      setBusy(false)
    }
  }

  const chip = (active: boolean) =>
    `min-h-10 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary/15 text-primary'
        : 'border-border text-text-secondary hover:border-border-strong hover:text-text-primary'
    }`
  const yesterday = addDays(today, -1)

  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">Öğün Fotoğrafı</h2>
      <p className="mt-1 text-xs text-text-muted">
        Yalnızca sen ve koçun görürsün · {MEAL_PHOTO_RETENTION_DAYS} gün saklanır
      </p>

      <div role="group" aria-label="Gün" className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={day === today} onClick={() => setDay(today)} className={chip(day === today)}>
          Bugün
        </button>
        <button type="button" aria-pressed={day === yesterday} onClick={() => setDay(yesterday)} className={chip(day === yesterday)}>
          Dün
        </button>
        <input
          type="date"
          value={day}
          min={earliest}
          max={today}
          aria-label="Başka bir gün"
          onChange={(event) => event.target.value && setDay(event.target.value)}
          className={`${chip(day !== today && day !== yesterday)} bg-transparent [color-scheme:dark]`}
        />
        {countToday > 0 ? <span className="text-xs text-text-muted">{countToday} öğün eklendi</span> : null}
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-xs font-medium text-text-secondary">Hangi öğün?</legend>
        <div className="flex flex-wrap gap-2">
          {MEAL_SLOTS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={slot === item.value}
              onClick={() => setSlot(item.value)}
              className={chip(slot === item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="sr-only">Not (isteğe bağlı)</span>
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={300}
          placeholder="Not (isteğe bağlı): 150 g tavuk, 1 kase pilav"
          className={inputClasses}
        />
      </label>

      {/* Two inputs: with `capture` the phone opens its camera (in the Android app that is the only way it does),
          without it the gallery. A computer has no camera to speak of, so it gets the one "choose" button. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(event) => void send(event.target)} />
      <input ref={gallery} type="file" accept="image/*" className="hidden" onChange={(event) => void send(event.target)} />
      <div className="mt-4 grid grid-cols-2 gap-2 [@media(pointer:fine)]:grid-cols-1">
        <button
          type="button"
          disabled={busy}
          onClick={() => camera.current?.click()}
          className="flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-3 text-xs font-bold uppercase tracking-wide text-white transition-[transform,opacity] active:scale-[0.98] disabled:opacity-60 [@media(pointer:fine)]:hidden"
        >
          <CameraIcon className="h-5 w-5" />
          {busy ? 'Gönderiliyor…' : 'Fotoğraf çek'}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => gallery.current?.click()}
          className="flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border-strong px-3 text-xs font-bold uppercase tracking-wide text-text-primary transition-[transform,opacity] active:scale-[0.98] disabled:opacity-60 [@media(pointer:fine)]:border-0 [@media(pointer:fine)]:bg-primary [@media(pointer:fine)]:text-white"
        >
          <span className="[@media(pointer:coarse)]:hidden">{busy ? 'Gönderiliyor…' : 'Fotoğraf seç'}</span>
          <span className="[@media(pointer:fine)]:hidden">Galeriden seç</span>
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-xs text-error">
          {error}
        </p>
      ) : done ? (
        <p role="status" className="mt-3 text-xs text-success">
          {done}
        </p>
      ) : null}
    </div>
  )
}

function MealThumb({ photo, source }: { photo: MealPhoto; source: MealPhotoSource }) {
  const { url, error } = useAuthedImage(source.contentPath(photo, true), source.headers)
  if (error) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-xl bg-error/10 p-2 text-center text-xs text-error">
        Yüklenemedi
      </div>
    )
  }
  if (!url) {
    return <div className="aspect-square animate-pulse rounded-xl bg-surface-elevated" />
  }
  return <img src={url} alt={`${slotLabel(photo.slot)} fotoğrafı`} className="aspect-square w-full rounded-xl object-cover" />
}

/** The photo full screen, with a delete button below it. */
function MealViewer({
  photo,
  source,
  caption,
  onClose,
  onDelete,
}: {
  photo: MealPhoto
  source: MealPhotoSource
  caption: string
  onClose: () => void
  onDelete: () => void
}) {
  const { url, error } = useAuthedImage(source.contentPath(photo, false), source.headers)
  return (
    <>
      <ImageLightbox url={url} error={error} caption={caption} onClose={onClose} />
      <button
        type="button"
        onClick={onDelete}
        className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-[71] flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full border border-white/20 bg-black/70 px-5 text-xs font-bold uppercase tracking-wide text-white"
      >
        <TrashIcon className="h-4 w-4" />
        Sil
      </button>
    </>
  )
}
