import { describe, expect, it } from 'vitest'

import { PHOTO_ACCEPT, isAcceptedPhoto } from './photoTypes'

describe('isAcceptedPhoto', () => {
  it('takes JPEG and PNG whatever the casing', () => {
    expect(isAcceptedPhoto({ type: 'image/jpeg' })).toBe(true)
    expect(isAcceptedPhoto({ type: 'IMAGE/PNG' })).toBe(true)
  })

  it('refuses WebP, whose metadata the server cannot strip, and anything else', () => {
    expect(isAcceptedPhoto({ type: 'image/webp' })).toBe(false)
    expect(isAcceptedPhoto({ type: 'image/svg+xml' })).toBe(false)
    expect(isAcceptedPhoto({ type: '' })).toBe(false)
  })

  it('offers no WebP in the file picker', () => {
    expect(PHOTO_ACCEPT).toBe('image/jpeg,image/png')
  })
})
