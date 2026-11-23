/**
 * A calendar file (.ics, RFC 5545) for one appointment, so the phone's own calendar holds it and reminds the member
 * too. Written by hand: one event, nothing a library would add.
 */
export interface CalendarEvent {
  uid: string
  start: Date
  durationMinutes: number
  title: string
  description?: string
  location?: string
  /** Minutes before the start for the calendar's own alarm; none when absent. */
  alarmMinutesBefore?: number
}

/** 20261120T121500Z: the form every calendar reads without a time-zone table. */
export function icsTime(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
}

/** Commas, semicolons, backslashes and line breaks are special in a text value. */
export function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Lines longer than 75 octets are folded: a line break and one space, which readers join back. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const width = new TextEncoder().encode(char).length
    if (size + width > (parts.length === 0 ? 75 : 74)) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += width
  }
  parts.push(current)
  return parts.join('\r\n ')
}

export function calendarFile(event: CalendarEvent, now: Date = new Date()): string {
  const end = new Date(event.start.getTime() + event.durationMinutes * 60_000)
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//S2000 Coaching//Randevu//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(event.start)}`,
    `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(event.title)}`,
  ]
  if (event.description) lines.push(`DESCRIPTION:${icsText(event.description)}`)
  if (event.location) lines.push(`LOCATION:${icsText(event.location)}`)
  if (event.location && /^https:\/\//i.test(event.location)) lines.push(`URL:${event.location}`)
  if (event.alarmMinutesBefore != null) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(event.title)}`, `TRIGGER:-PT${event.alarmMinutesBefore}M`, 'END:VALARM')
  }
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
