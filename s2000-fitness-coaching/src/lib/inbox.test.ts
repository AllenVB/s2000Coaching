import { describe, expect, it } from 'vitest'

import { appRouteOf, byDay, formCheckError, isWebLink, slotDay, slotTime, youtubeUrl } from '@/lib/inbox'

describe('appointments', () => {
  it('shows the time as the clock reads in Türkiye', () => {
    expect(slotDay('2026-11-19T07:30:00Z')).toBe('Perşembe, 19 Kasım')
    expect(slotTime('2026-11-19T07:30:00Z')).toBe('10:30')
    // 22:00 UTC is already the next day in Istanbul.
    expect(slotDay('2026-11-19T22:00:00Z')).toBe('Cuma, 20 Kasım')
  })

  it('groups slots under their day in order', () => {
    const groups = byDay([
      { startsAt: '2026-11-19T07:00:00Z' },
      { startsAt: '2026-11-19T08:00:00Z' },
      { startsAt: '2026-11-20T07:00:00Z' },
    ])
    expect(groups.map((group) => [group.day, group.slots.length])).toEqual([
      ['Perşembe, 19 Kasım', 2],
      ['Cuma, 20 Kasım', 1],
    ])
  })

  it('links only https addresses', () => {
    expect(isWebLink('https://meet.google.com/abc')).toBe(true)
    expect(isWebLink("WhatsApp'tan arayacağım")).toBe(false)
    expect(isWebLink(null)).toBe(false)
  })
})

describe('form checks', () => {
  it('needs the exercise and a link', () => {
    expect(formCheckError('', 'https://youtu.be/x')).toBe('Hangi hareket olduğunu yaz.')
    expect(formCheckError('Squat', 'youtu.be/x')).toContain('bağlantısını')
    expect(formCheckError('Squat', 'https://youtu.be/x')).toBeNull()
  })

  it('opens the clip where it starts', () => {
    expect(youtubeUrl({ id: 'abc', startSeconds: 0 })).toBe('https://www.youtube.com/watch?v=abc')
    expect(youtubeUrl({ id: 'abc', startSeconds: 42 })).toBe('https://www.youtube.com/watch?v=abc&t=42s')
  })
})

describe('notification links', () => {
  it('maps the website addresses the server writes to the app screens', () => {
    expect(appRouteOf('/uye/mesajlar')).toBe('/uye/mesajlar')
    expect(appRouteOf('/uye/mesajlar?sekme=form')).toBe('/uye/mesajlar?sekme=form')
    expect(appRouteOf('/uye/mesajlar?sekme=randevu')).toBe('/uye/mesajlar?sekme=randevu')
    expect(appRouteOf('/uye/olcumlerim?sekme=aylik')).toBe('/uye/olcumler')
    expect(appRouteOf('/uye/planlarim')).toBe('/uye/planlar')
    expect(appRouteOf('/uye/gunluk')).toBe('/uye/planlar')
    expect(appRouteOf('/uye')).toBe('/uye')
    expect(appRouteOf('/somewhere/else')).toBe('/uye')
  })
})
