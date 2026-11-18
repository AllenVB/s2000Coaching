import { useEffect, useRef, useState } from 'react'

const MAX_SECONDS = 90

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return ''
  for (const type of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']) {
    if (MediaRecorder.isTypeSupported(type)) return type
  }
  return ''
}

/**
 * Press to record, press again to send; stops by itself at a minute and a half. Uses the phone's microphone (the
 * browser, or the app, asks for permission the first time). Hidden where the browser cannot record at all.
 */
export function VoiceRecorder({ onRecorded, disabled }: { onRecorded: (audio: Blob, seconds: number) => void; disabled?: boolean }) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const startedAt = useRef(0)

  useEffect(() => {
    if (!recording) return
    const tick = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt.current) / 1000
      setSeconds(Math.floor(elapsed))
      if (elapsed >= MAX_SECONDS) recorder.current?.stop()
    }, 250)
    return () => window.clearInterval(tick)
  }, [recording])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), [])

  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return null
  }

  const start = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = pickMimeType()
      const media = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      media.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      media.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        setRecording(false)
        const elapsed = Math.min(MAX_SECONDS, (Date.now() - startedAt.current) / 1000)
        const audio = new Blob(chunks, { type: media.mimeType || mimeType || 'audio/webm' })
        if (elapsed >= 1 && audio.size > 0) onRecorded(audio, elapsed)
      }
      recorder.current = media
      startedAt.current = Date.now()
      setSeconds(0)
      media.start()
      setRecording(true)
    } catch {
      setError('Mikrofona erişilemedi. İzin verip tekrar dene.')
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => (recording ? recorder.current?.stop() : void start())}
        aria-label={recording ? 'Kaydı bitir ve gönder' : 'Sesli mesaj kaydet'}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
          recording ? 'border-error bg-error/15 text-error' : 'border-border text-text-secondary hover:text-text-primary'
        }`}
      >
        🎤 {recording ? `Bitir ve gönder · ${seconds} sn` : 'Ses'}
      </button>
      {error ? <span className="text-xs text-error">{error}</span> : null}
    </span>
  )
}
