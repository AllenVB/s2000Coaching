/**
 * Dates as the API reads them: "YYYY-MM-DD" in Türkiye's time, the zone the server checks a day against. Türkiye has
 * been on UTC+3 all year since 2016, so the offset is fixed here instead of trusting the phone's zone (a member abroad
 * still logs Istanbul's day, as on the website) or the Intl time-zone data.
 */
const TURKEY_OFFSET_MS = 3 * 60 * 60 * 1000

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const SHORT_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

/** Today in Türkiye, "2026-12-17". */
export function todayIso(now: Date = new Date()): string {
  return new Date(now.getTime() + TURKEY_OFFSET_MS).toISOString().slice(0, 10)
}

/** The date `days` away from an ISO date, in the same form; worked in UTC so no clock change can move it. */
export function shiftDay(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

/** Whether a string is a real calendar day written "YYYY-MM-DD" (what a typed date must be before it is sent). */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const [year, month, day] = text.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

/** "17 Aralık 2026" from "2026-12-17" (a day, not an instant: no zone can move it). */
export function dayText(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  return `${day} ${MONTHS[month - 1] ?? ''} ${year}`
}

/** "17 Ara" from "2026-12-17". */
export function shortDayText(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split('-').map(Number)
  return `${day} ${SHORT_MONTHS[month - 1] ?? ''}`
}

/** "Aralık 2026" from "2026-12". */
export function monthText(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return `${MONTHS[number - 1] ?? ''} ${year}`
}

/** "17.12.2026 14:05" from an instant, as the clock read it in Türkiye. */
export function dateTimeText(instant: string): string {
  const shifted = new Date(new Date(instant).getTime() + TURKEY_OFFSET_MS)
  if (Number.isNaN(shifted.getTime())) return ''
  const iso = shifted.toISOString()
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)} ${iso.slice(11, 16)}`
}

/** "Bugün", "Dün", or the day written out, for the chips that pick a log's date. */
export function relativeDayText(iso: string, today: string = todayIso()): string {
  if (iso === today) return 'Bugün'
  if (iso === shiftDay(today, -1)) return 'Dün'
  return dayText(iso)
}

/** "1.234,5" — a number the Turkish way, at most one decimal. */
export function amountText(value: number): string {
  const rounded = Math.round(value * 10) / 10
  const [whole, fraction] = Math.abs(rounded).toFixed(1).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${rounded < 0 ? '-' : ''}${grouped}${fraction === '0' ? '' : `,${fraction}`}`
}
