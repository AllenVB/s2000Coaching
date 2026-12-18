import { describe, expect, it } from 'vitest'

import { coachRouteOf, pushPathOf, routeOfPush } from '@/lib/pushLinks'

const ID = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b'

describe('tapped notifications', () => {
  const tapped = (data: Record<string, unknown> | null, trigger?: unknown) => ({ notification: { request: { content: { data }, trigger } } })

  it('finds the path on iOS (top of the payload) and on Android (Firebase data)', () => {
    expect(pushPathOf(tapped(null, { type: 'push', payload: { aps: {}, url: '/uye/mesajlar' } }))).toBe('/uye/mesajlar')
    expect(pushPathOf(tapped({}, { type: 'push', remoteMessage: { data: { url: '/uye/gunluk' } } }))).toBe('/uye/gunluk')
    expect(pushPathOf(tapped({ url: '/uye' }))).toBe('/uye')
  })

  it('ignores anything that is not a path of the site', () => {
    expect(pushPathOf(tapped({ url: 'https://evil.example' }))).toBeNull()
    expect(pushPathOf(tapped(null))).toBeNull()
  })
})

describe("the coach's notification links", () => {
  it('opens the student file, on the right section where there is one', () => {
    expect(coachRouteOf(`/yonetim/ogrenciler/${ID}/form-kontrol`)).toBe(`/ogrenci/${ID}?bolum=form`)
    expect(coachRouteOf(`/yonetim/ogrenciler/${ID}/haftalik`)).toBe(`/ogrenci/${ID}`)
    expect(coachRouteOf(`/yonetim/ogrenciler/${ID}`)).toBe(`/ogrenci/${ID}`)
    expect(coachRouteOf(`/yonetim/mesajlar?uye=${ID}`)).toBe(`/ogrenci/${ID}?bolum=mesaj`)
  })

  it('opens the app tab for the rest, and the panel for what the app has no screen for', () => {
    expect(coachRouteOf('/yonetim/mesajlar')).toBe('/koc/mesajlar')
    expect(coachRouteOf('/yonetim/randevular')).toBe('/koc/randevular')
    expect(coachRouteOf('/yonetim/satis?bolum=siparisler')).toBe('/koc')
  })

  it('sends a member to the member screens', () => {
    expect(routeOfPush('/uye/mesajlar?sekme=randevu', 'member')).toBe('/uye/mesajlar?sekme=randevu')
    expect(routeOfPush('/yonetim/randevular', 'coach')).toBe('/koc/randevular')
  })
})
