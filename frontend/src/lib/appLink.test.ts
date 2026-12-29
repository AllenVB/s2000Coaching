import { describe, expect, it } from 'vitest'

import { appAddress, readAppLink } from '@/lib/appLink'

describe('the app link in a code e-mail', () => {
  it('reads the step, the code and the address, a "+" in it included', () => {
    expect(readAppLink('#adim=sifre&kod=123456&eposta=ayse%2Bkoc%40example.com')).toEqual({
      step: 'sifre',
      code: '123456',
      email: 'ayse+koc@example.com',
    })
  })

  it('ignores anything that is not such a link', () => {
    for (const hash of ['', '#', '#adim=baska&kod=123456&eposta=a@b.c', '#adim=onay&kod=12&eposta=a@b.c', '#adim=onay&kod=123456']) {
      expect(readAppLink(hash)).toBeNull()
    }
  })

  it('opens the app on the same step with the values intact', () => {
    const address = appAddress({ step: 'onay', code: '123456', email: 'ayse+koc@example.com' })
    expect(address.startsWith('s2000fitness://giris?')).toBe(true)
    expect(Object.fromEntries(new URLSearchParams(address.split('?')[1]))).toEqual({ adim: 'onay', kod: '123456', eposta: 'ayse+koc@example.com' })
    expect(appAddress(null)).toBe('s2000fitness://giris')
  })
})
