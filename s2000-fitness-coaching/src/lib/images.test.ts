import { describe, expect, it } from 'vitest'

import { imagePart, imageProblem, MAX_PHOTO_BYTES } from '@/lib/images'

describe('picked photos', () => {
  it('lets through a photo the server takes, also when the phone gives no size or type', () => {
    expect(imageProblem({ uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileSize: 2_000_000 })).toBeNull()
    expect(imageProblem({ uri: 'file:///a.jpg' })).toBeNull()
  })

  it('stops one that is too large or in a format the server cannot read', () => {
    expect(imageProblem({ uri: 'file:///a.jpg', fileSize: MAX_PHOTO_BYTES + 1 })).toMatch(/8 MB/)
    expect(imageProblem({ uri: 'file:///a.heic', mimeType: 'image/heic' })).toMatch(/biçimi/)
  })

  it('names the file part after its type, JPEG by default', () => {
    expect(imagePart({ uri: 'file:///x', mimeType: 'image/png' }, 'foto')).toEqual({ uri: 'file:///x', name: 'foto.png', type: 'image/png' })
    expect(imagePart({ uri: 'file:///x' }, 'ogun')).toEqual({ uri: 'file:///x', name: 'ogun.jpg', type: 'image/jpeg' })
  })
})
