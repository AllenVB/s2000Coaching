import { useState, type FormEvent } from 'react'

import type { RecordSource } from '@/api/monthlyRecordApi'
import { DerivedFigures } from '@/components/records/DerivedFigures'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PencilIcon, PlusIcon, TrashIcon } from '@/components/ui/icons'
import { todayIso } from '@/lib/date'
import type { MemberGender } from '@/types/member'
import {
  FIGURES,
  MAX_PER_MONTH,
  countInMonth,
  formatDay,
  formatPeriod,
  parseFigure,
  type FigureKey,
  type MonthlyRecord,
  type MonthlyRecordInput,
} from '@/types/monthlyRecord'

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-right text-sm text-text-primary focus:border-primary'

/**
 * Body figures as tables: one per day they were taken (up to four a month), a pencil to change it, a bin to
 * remove it. Used for the member's own page and, with another source, for the coach.
 */
export function MonthlyRecordsPanel({
  source,
  immutable = false,
  gender = null,
  profileHeightCm = null,
}: {
  source: RecordSource
  immutable?: boolean
  /** Used for the derived values (body fat needs the sex). */
  gender?: MemberGender | null
  profileHeightCm?: number | null
}) {
  const [editing, setEditing] = useState<'new' | string | null>(null)
  // A saved table is final for the member: the form is always open for the next one, asks "are you
  // sure" before saving, and the cards have neither pencil nor bin. Only the coach corrects a row.
  const [formVersion, setFormVersion] = useState(0)
  const [deleting, setDeleting] = useState<MonthlyRecord | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const records = source.records ?? []

  const confirmDelete = async () => {
    if (!deleting) {
      return
    }
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await source.remove(deleting.id)
      setDeleting(null)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Silinemedi.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {immutable ? (
        <RecordForm
          key={formVersion}
          gender={gender}
          profileHeightCm={profileHeightCm}
          existing={records}
          source={source}
          confirmBeforeSaving
          onDone={() => setFormVersion((version) => version + 1)}
        />
      ) : null}

      {!immutable && editing === null ? (
        <div>
          <Button onClick={() => setEditing('new')}>
            <PlusIcon className="h-4 w-4" />
            Yeni Kayıt Ekle
          </Button>
        </div>
      ) : null}

      {!immutable && editing === 'new' ? (
        <RecordForm
          gender={gender}
          profileHeightCm={profileHeightCm}
          existing={records}
          source={source}
          onDone={() => setEditing(null)}
        />
      ) : null}

      {source.isLoading ? <p className="text-sm text-text-muted">Yükleniyor…</p> : null}
      {source.error ? (
        <p role="alert" className="text-sm text-error">
          {source.error.message}
        </p>
      ) : null}
      {!source.isLoading && !source.error && records.length === 0 && editing !== 'new' ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
          {immutable
            ? 'Henüz kayıtlı bir ölçün yok. Yukarıdaki tabloyu doldurup kaydet.'
            : 'Henüz bir kayıt eklenmedi. “Yeni Kayıt Ekle” ile ilk tabloyu oluştur.'}
        </p>
      ) : null}

      {records.map((record) =>
        !immutable && editing === record.id ? (
          <RecordForm
            key={record.id}
            gender={gender}
            profileHeightCm={profileHeightCm}
            record={record}
            existing={records}
            source={source}
            onDone={() => setEditing(null)}
          />
        ) : (
          <RecordCard
            key={record.id}
            record={record}
            gender={gender}
            profileHeightCm={profileHeightCm}
            onEdit={immutable ? undefined : () => setEditing(record.id)}
            onDelete={
              immutable
                ? undefined
                : () => {
                    setDeleteError(null)
                    setDeleting(record)
                  }
            }
          />
        ),
      )}

      {deleting ? (
        <ConfirmDialog
          title="Kaydı Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={isDeleting}
          error={deleteError}
          description={`${formatDay(deleting.recordedOn)} tarihli tabloyu silmek istediğine emin misin?`}
          onCancel={() => setDeleting(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  )
}

function RecordCard({
  record,
  gender,
  profileHeightCm,
  onEdit,
  onDelete,
}: {
  record: MonthlyRecord
  gender: MemberGender | null
  profileHeightCm: number | null
  onEdit?: () => void
  onDelete?: () => void
}) {
  const label = formatDay(record.recordedOn)
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <header className="mb-4 flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">{label}</h2>
        {onEdit && onDelete ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onEdit}
              aria-label={`${label} verilerini düzenle`}
              className="text-text-muted transition-colors hover:text-primary"
            >
              <PencilIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`${label} verilerini sil`}
              className="text-text-muted transition-colors hover:text-error"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </header>
      <table className="w-full border-collapse text-sm">
        <tbody>
          {FIGURES.map((figure) => {
            const value = record[figure.key]
            return (
              <tr key={figure.key} className="border-b border-border/60 last:border-0">
                <th scope="row" className="py-2 pr-4 text-left font-medium text-text-secondary">
                  {figure.label}
                </th>
                <td className="py-2 text-right text-text-primary">
                  {value === null ? '—' : `${value.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} ${figure.unit}`}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <DerivedFigures figures={record} gender={gender} profileHeightCm={profileHeightCm} />
    </section>
  )
}

function RecordForm({
  gender,
  profileHeightCm,
  record,
  existing,
  source,
  onDone,
  confirmBeforeSaving = false,
}: {
  gender: MemberGender | null
  profileHeightCm: number | null
  record?: MonthlyRecord
  existing: MonthlyRecord[]
  source: RecordSource
  onDone: () => void
  /** Ask "are you sure, this cannot be changed" before the table is saved. */
  confirmBeforeSaving?: boolean
}) {
  const today = todayIso()
  const [date, setDate] = useState(record?.recordedOn ?? today)
  const [pending, setPending] = useState<MonthlyRecordInput | null>(null)
  const [values, setValues] = useState<Record<FigureKey, string>>(() =>
    Object.fromEntries(FIGURES.map((figure) => [figure.key, record?.[figure.key]?.toString() ?? ''])) as Record<
      FigureKey,
      string
    >,
  )
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!record) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        setError('Ölçümü yaptığın günü seç.')
        return
      }
      if (date > today) {
        setError('Gelecekteki bir gün için veri girilemez.')
        return
      }
      if (existing.some((row) => row.recordedOn === date)) {
        setError(
          confirmBeforeSaving
            ? `${formatDay(date)} için zaten kayıt var; kaydedilen veriler değiştirilemez. Düzeltme için koçuna yaz.`
            : `${formatDay(date)} için zaten bir tablo var; kalem simgesiyle düzenle.`,
        )
        return
      }
      if (countInMonth(existing, date.slice(0, 7)) >= MAX_PER_MONTH) {
        setError(
          confirmBeforeSaving
            ? `${formatPeriod(date.slice(0, 7))} için en fazla ${MAX_PER_MONTH} kayıt girilebilir. Düzeltme için koçuna yaz.`
            : `${formatPeriod(date.slice(0, 7))} için en fazla ${MAX_PER_MONTH} kayıt girilebilir; birini silip yenisini ekleyebilirsin.`,
        )
        return
      }
    }

    const input = {} as MonthlyRecordInput
    for (const figure of FIGURES) {
      const parsed = parseFigure(values[figure.key])
      if (parsed === 'invalid') {
        setError(`${figure.label} için geçerli bir sayı gir.`)
        return
      }
      input[figure.key] = parsed
    }
    if (FIGURES.every((figure) => input[figure.key] === null)) {
      setError('En az bir değer gir.')
      return
    }

    if (confirmBeforeSaving) {
      setPending(input)
      return
    }
    await commit(input)
  }

  const commit = async (input: MonthlyRecordInput) => {
    setIsSaving(true)
    try {
      if (record) {
        await source.update(record.id, input)
      } else {
        await source.create({ ...input, recordedOn: date })
      }
      onDone()
    } catch (saveError) {
      setPending(null)
      setError(saveError instanceof Error ? saveError.message : 'Kaydedilemedi.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className="rounded-2xl border border-primary/40 bg-surface p-5 sm:p-6"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">
          {record ? `${formatDay(record.recordedOn)} verilerini düzenle` : confirmBeforeSaving ? 'Yeni Ölçü Girişi' : 'Yeni kayıt'}
        </h2>
        {record ? null : (
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            Tarih
            <input
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
              className="h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-text-primary focus:border-primary"
            />
          </label>
        )}
      </header>
      {record ? null : (
        <p className="mb-3 text-xs text-text-muted">
          {formatPeriod(date.slice(0, 7))} ayında {countInMonth(existing, date.slice(0, 7))} / {MAX_PER_MONTH} ölçü kaydı var. Kontroller 2 haftada bir: bir ayda en fazla {MAX_PER_MONTH} gün; uygulamadan kilo girilen günler de sayılır.
        </p>
      )}

      <table className="w-full border-collapse text-sm">
        <tbody>
          {FIGURES.map((figure) => (
            <tr key={figure.key} className="border-b border-border/60 last:border-0">
              <th scope="row" className="py-1.5 pr-4 text-left font-medium">
                <label htmlFor={`fig-${figure.key}`} className="text-text-secondary">
                  {figure.label}
                </label>
              </th>
              <td className="w-40 py-1.5">
                <div className="flex items-center gap-2">
                  <input
                    id={`fig-${figure.key}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={values[figure.key]}
                    onChange={(event) => setValues((current) => ({ ...current, [figure.key]: event.target.value }))}
                    className={INPUT_CLASS}
                  />
                  <span className="w-6 text-xs text-text-muted">{figure.unit}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <DerivedFigures figures={liveFigures(values)} gender={gender} profileHeightCm={profileHeightCm} />

      {error ? (
        <p role="alert" className="mt-4 text-sm text-error">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone} disabled={isSaving}>
          Vazgeç
        </Button>
      </div>
      {pending ? (
        <ConfirmDialog
          title="Verileri Kaydet"
          confirmLabel="Evet, Kaydet"
          isPending={isSaving}
          error={error}
          description={`${formatDay(date)} tarihi için girdiğin verilerin doğru olduğundan emin misin? Kaydedilen veriler sonradan değiştirilemez ve silinemez.`}
          onCancel={() => setPending(null)}
          onConfirm={() => commit(pending)}
        />
      ) : null}
    </form>
  )
}

/** The form's text fields as numbers; anything unreadable counts as not entered. */
function liveFigures(values: Record<FigureKey, string>): Omit<MonthlyRecord, 'id' | 'period' | 'recordedOn' | 'updatedAt'> {
  const read = (key: FigureKey): number | null => {
    const parsed = parseFigure(values[key])
    return typeof parsed === 'number' ? parsed : null
  }
  return Object.fromEntries(FIGURES.map((figure) => [figure.key, read(figure.key)])) as Omit<
    MonthlyRecord,
    'id' | 'period' | 'recordedOn' | 'updatedAt'
  >
}
