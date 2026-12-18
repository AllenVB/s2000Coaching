/**
 * The member's body-figure tables (website: MonthlyRecordsPanel, DerivedFigures). For the member a saved table is
 * final: there is no editing or deleting in the app or on the site, only the coach corrects one. A month holds up to
 * four tables, each on its own day, never in the future.
 */
import { derive } from '@/shared/bodyMetrics'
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

export type FigureValues = Record<FigureKey, string>

export function emptyFigures(): FigureValues {
  return Object.fromEntries(FIGURES.map((figure) => [figure.key, ''])) as FigureValues
}

/** The table to send for `date`, or why it cannot be saved. */
export function recordInput(
  values: FigureValues,
  date: string,
  existing: MonthlyRecord[],
  today: string,
): { input: MonthlyRecordInput } | { error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Ölçümü yaptığın günü seç.' }
  if (date > today) return { error: 'Gelecekteki bir gün için veri girilemez.' }
  if (existing.some((row) => row.recordedOn === date)) {
    return { error: `${formatDay(date)} için zaten kayıt var; kaydedilen veriler değiştirilemez. Düzeltme için koçuna yaz.` }
  }
  if (countInMonth(existing, date.slice(0, 7)) >= MAX_PER_MONTH) {
    return { error: `${formatPeriod(date.slice(0, 7))} için en fazla ${MAX_PER_MONTH} kayıt girilebilir. Düzeltme için koçuna yaz.` }
  }
  const input = { recordedOn: date } as MonthlyRecordInput
  for (const figure of FIGURES) {
    const parsed = parseFigure(values[figure.key])
    if (parsed === 'invalid') return { error: `${figure.label} için geçerli bir sayı gir.` }
    input[figure.key] = parsed
  }
  if (FIGURES.every((figure) => input[figure.key] === null)) return { error: 'En az bir değer gir.' }
  return { input }
}

/** The figures being typed, as a record the derived values can be worked out from (anything unreadable is left out). */
export function liveRecord(values: FigureValues): MonthlyRecord {
  const record = { id: '', period: '', recordedOn: '', updatedAt: '' } as MonthlyRecord
  for (const figure of FIGURES) {
    const parsed = parseFigure(values[figure.key])
    record[figure.key] = typeof parsed === 'number' ? parsed : null
  }
  return record
}

/** "23,0": a fixed number of decimals, with the Turkish comma. */
function decimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',')
}

/**
 * What follows from a table: BMI, body fat (a tape-measure ESTIMATE by the US Navy method, and so everything built on
 * it), lean mass, FFMI and shoulder-to-waist. A value that cannot be worked out is null ("—").
 */
export function derivedRows(record: MonthlyRecord, gender: MemberGender | null, profileHeightCm: number | null): [string, string | null][] {
  const d = derive(record, gender, profileHeightCm)
  return [
    ['VKİ', d.bmi !== null ? decimal(d.bmi, 1) : null],
    ['Yağ oranı (tahmin)', d.bodyFatPercent !== null ? `%${decimal(d.bodyFatPercent, 1)}` : null],
    ['Yağsız kütle oranı', d.leanMassPercent !== null ? `%${decimal(d.leanMassPercent, 1)}` : null],
    ['Yağsız kütle', d.leanMassKg !== null ? `${decimal(d.leanMassKg, 1)} kg` : null],
    ['FFMI', d.ffmi !== null ? decimal(d.ffmi, 1) : null],
    ['Omuz / bel oranı', d.shoulderWaistRatio !== null ? decimal(d.shoulderWaistRatio, 2) : null],
  ]
}
