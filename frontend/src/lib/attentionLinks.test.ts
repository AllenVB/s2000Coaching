import { describe, expect, it } from 'vitest'

import { attentionLink } from '@/lib/attentionLinks'

describe('attentionLink', () => {
  it('sends each reason to where it is dealt with', () => {
    expect(attentionLink('MESSAGE', 'm1')).toBe('/yonetim/mesajlar?uye=m1')
    expect(attentionLink('CHECK_IN', 'm1')).toBe('/yonetim/ogrenciler/m1/haftalik')
    expect(attentionLink('FORM_CHECK', 'm1')).toBe('/yonetim/ogrenciler/m1/form-kontrol')
    expect(attentionLink('APPOINTMENT_LINK', 'm1')).toBe('/yonetim/randevular')
    expect(attentionLink('OVER_TARGET', 'm1')).toBe('/yonetim/ogrenciler/m1/beslenme-kayitlari')
    expect(attentionLink('MEMBERSHIP_ENDING', 'm1')).toBe('/yonetim/ogrenciler/m1/bilgiler')
  })

  it('opens the overview for anything else', () => {
    expect(attentionLink('LOW_MOOD', 'm1')).toBe('/yonetim/ogrenciler/m1')
    expect(attentionLink('DELETION_REQUEST', 'm1')).toBe('/yonetim/ogrenciler/m1')
  })
})
