import { describe, expect, it } from 'vitest'

import { calendarFile, icsText, icsTime } from '@/lib/ics'

describe('calendarFile', () => {
  const event = {
    uid: 'slot-1@s2000coaching.me',
    start: new Date('2026-11-20T11:20:00Z'),
    durationMinutes: 30,
    title: 'Koçunla görüşme',
    description: 'Görüşme: https://meet.google.com/abc-defg-hij',
    location: 'https://meet.google.com/abc-defg-hij',
    alarmMinutesBefore: 30,
  }

  it('writes one event with UTC times, the end from the length, and an alarm', () => {
    const text = calendarFile(event, new Date('2026-11-19T08:00:00Z'))
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(text).toContain('DTSTART:20261120T112000Z')
    expect(text).toContain('DTEND:20261120T115000Z')
    expect(text).toContain('DTSTAMP:20261119T080000Z')
    expect(text).toContain('UID:slot-1@s2000coaching.me')
    expect(text).toContain('URL:https://meet.google.com/abc-defg-hij')
    expect(text).toContain('TRIGGER:-PT30M')
    expect(text.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
  })

  it('leaves out the link line for a place that is not a web address', () => {
    const text = calendarFile({ ...event, location: "WhatsApp'tan arayacağım", alarmMinutesBefore: undefined })
    expect(text).toContain("LOCATION:WhatsApp'tan arayacağım")
    expect(text).not.toContain('URL:')
    expect(text).not.toContain('VALARM')
  })

  it('folds long lines without splitting a Turkish letter', () => {
    const long = 'ğ'.repeat(60)
    const text = calendarFile({ ...event, description: long })
    const folded = text.split('\r\n').filter((line) => line.startsWith('DESCRIPTION') || line.startsWith(' ğ'))
    expect(folded.length).toBeGreaterThan(1)
    expect(folded.join('').replace(/ /g, '')).toContain('ğ'.repeat(60))
  })
})

describe('icsText / icsTime', () => {
  it('escapes the characters that are special in a value', () => {
    expect(icsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne')
  })
  it('drops the milliseconds and separators', () => {
    expect(icsTime(new Date('2026-01-02T03:04:05.678Z'))).toBe('20260102T030405Z')
  })
})
