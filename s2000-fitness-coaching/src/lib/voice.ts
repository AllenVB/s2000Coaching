/** Voice messages: the server keeps one up to 90 seconds and 3 MB, as AAC in an MP4 (.m4a) box from the phone. */
export const MAX_VOICE_SECONDS = 90
export const MAX_VOICE_BYTES = 3 * 1024 * 1024

/** "0:07", "1:30". */
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** What is wrong with a recording before it is sent, or null. */
export function voiceProblem(seconds: number, bytes: number | null): string | null {
  if (seconds < 1) return 'Kayıt çok kısa; düğmeye basıp konuş, bitince durdur.'
  if (seconds > MAX_VOICE_SECONDS + 1) return `Sesli mesaj en fazla ${MAX_VOICE_SECONDS} saniye olabilir.`
  if (bytes != null && bytes > MAX_VOICE_BYTES) return 'Kayıt 3 MB sınırını aşıyor; daha kısa bir mesaj kaydet.'
  return null
}

/** The recording as a React Native FormData file part; the server reads the type from it. */
export function voicePart(uri: string): { uri: string; name: string; type: string } {
  return { uri, name: 'ses.m4a', type: 'audio/mp4' }
}

/**
 * Whether the phone can play a voice message of this type. The website records WebM/Opus in Chrome and Firefox,
 * which the iPhone's player does not read; Android plays both.
 */
export function playableOn(platform: string, contentType: string): boolean {
  const type = contentType.toLowerCase().split(';')[0].trim()
  if (platform !== 'ios') return true
  return type !== 'audio/webm' && type !== 'audio/ogg'
}
