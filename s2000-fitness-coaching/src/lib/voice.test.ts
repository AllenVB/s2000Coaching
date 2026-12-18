import { describe, expect, it } from 'vitest'

import { clockText, MAX_VOICE_BYTES, playableOn, voicePart, voiceProblem } from '@/lib/voice'

describe('voice messages', () => {
  it('writes a length as minutes and seconds', () => {
    expect(clockText(7)).toBe('0:07')
    expect(clockText(90)).toBe('1:30')
    expect(clockText(-3)).toBe('0:00')
  })

  it('refuses a recording that is too short, too long or too big', () => {
    expect(voiceProblem(0.4, 1000)).toMatch(/kısa/)
    expect(voiceProblem(95, 1000)).toMatch(/90 saniye/)
    expect(voiceProblem(30, MAX_VOICE_BYTES + 1)).toMatch(/3 MB/)
    expect(voiceProblem(30, null)).toBeNull()
    expect(voiceProblem(90.6, 500_000)).toBeNull()
  })

  it('sends the recording as an m4a file', () => {
    expect(voicePart('file:///cache/rec.m4a')).toEqual({ uri: 'file:///cache/rec.m4a', name: 'ses.m4a', type: 'audio/mp4' })
  })

  it('knows the iPhone cannot play the website\'s WebM recordings', () => {
    expect(playableOn('ios', 'audio/webm;codecs=opus')).toBe(false)
    expect(playableOn('ios', 'audio/mp4')).toBe(true)
    expect(playableOn('android', 'audio/webm')).toBe(true)
  })
})
