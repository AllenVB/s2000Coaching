import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio'
import { useEffect, useRef, useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, ErrorText } from '@/components/ui'
import { clockText, MAX_VOICE_SECONDS, playableOn, voiceProblem } from '@/lib/voice'
import { colors, radius, space } from '@/lib/theme'

/** Speech needs no stereo or music bitrate: mono AAC at 64 kbps keeps 90 seconds well under the 3 MB limit. */
const VOICE: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 }

/**
 * A voice message in a bubble: play and pause, with the time. The file is fetched with the session's token. The
 * website's WebM recordings cannot be played on an iPhone; that is said instead of a button that does nothing.
 */
export function VoicePlayer({ uri, token, contentType, durationSeconds, mine }: { uri: string; token: string; contentType: string; durationSeconds: number | null; mine: boolean }) {
  const ink = mine ? colors.canvas : colors.textPrimary
  if (!playableOn(Platform.OS, contentType)) {
    return (
      <Text style={[styles.note, { color: ink }]}>
        🎤 Sesli mesaj{durationSeconds ? ` (${clockText(durationSeconds)})` : ''}: web sitesinde kaydedildiği için iPhone'da çalınamıyor; web sitesinden dinleyebilirsin.
      </Text>
    )
  }
  return <LazyPlayer uri={uri} token={token} durationSeconds={durationSeconds} ink={ink} />
}

/** A thread can hold many voice messages: none is downloaded until its play button is pressed. */
function LazyPlayer({ uri, token, durationSeconds, ink }: { uri: string; token: string; durationSeconds: number | null; ink: string }) {
  const [opened, setOpened] = useState(false)
  if (opened) return <Player uri={uri} token={token} durationSeconds={durationSeconds} ink={ink} />
  return (
    <Pressable onPress={() => setOpened(true)} accessibilityRole="button" accessibilityLabel="Sesli mesajı dinle" style={styles.player}>
      <View style={[styles.playButton, { borderColor: ink }]}>
        <Text style={[styles.playIcon, { color: ink }]}>▶</Text>
      </View>
      <Text style={[styles.time, { color: ink }]}>🎤 {durationSeconds ? clockText(durationSeconds) : 'Sesli mesaj'}</Text>
    </Pressable>
  )
}

function Player({ uri, token, durationSeconds, ink }: { uri: string; token: string; durationSeconds: number | null; ink: string }) {
  const player = useAudioPlayer({ uri, headers: { Authorization: `Bearer ${token}` } })
  const status = useAudioPlayerStatus(player)
  // Opened by a press on the play button: start as soon as the file is in.
  const started = useRef(false)
  useEffect(() => {
    if (!status.isLoaded || started.current) return
    started.current = true
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).then(() => player.play())
  }, [status.isLoaded, player])
  const total = status.duration > 0 ? status.duration : (durationSeconds ?? 0)
  const toggle = () => {
    if (status.playing) {
      player.pause()
      return
    }
    void setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false })
    if (status.didJustFinish || (total > 0 && status.currentTime >= total - 0.1)) void player.seekTo(0)
    player.play()
  }
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={status.playing ? 'Sesli mesajı durdur' : 'Sesli mesajı dinle'}
      style={styles.player}
    >
      <View style={[styles.playButton, { borderColor: ink }]}>
        <Text style={[styles.playIcon, { color: ink }]}>{status.playing ? '❚❚' : '▶'}</Text>
      </View>
      <Text style={[styles.time, { color: ink }]}>
        🎤 {status.playing || status.currentTime > 0 ? `${clockText(status.currentTime)} / ` : ''}
        {total > 0 ? clockText(total) : status.isLoaded ? '' : 'yükleniyor…'}
      </Text>
    </Pressable>
  )
}

/**
 * Records a voice message (at most 90 seconds; it stops by itself there), lets it be heard back, then sends it.
 * The microphone is asked for only when recording starts.
 */
export function VoiceRecorder({
  onSend,
  sending,
  error,
  onClose,
}: {
  onSend: (uri: string, seconds: number, done: () => void) => void
  sending: boolean
  error: string | null
  onClose: () => void
}) {
  const recorder = useAudioRecorder(VOICE)
  const state = useAudioRecorderState(recorder, 250)
  const [take, setTake] = useState<{ uri: string; seconds: number; bytes: number } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Leaving the screen mid-recording: the 90-second stop must not fire on a recorder that is already released.
  useEffect(
    () => () => {
      if (limit.current) clearTimeout(limit.current)
    },
    [],
  )

  const stop = async () => {
    if (limit.current) clearTimeout(limit.current)
    limit.current = null
    const { durationMillis, fileSize: bytes } = recorder.getStatus()
    const seconds = durationMillis / 1000
    try {
      await recorder.stop()
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true })
    } catch (failure) {
      setProblem(failure instanceof Error ? failure.message : 'Kayıt durdurulamadı.')
      return
    }
    const uri = recorder.uri
    if (!uri) {
      setProblem('Kayıt alınamadı; tekrar dene.')
      return
    }
    const wrong = voiceProblem(seconds, bytes || null)
    if (wrong) {
      setProblem(wrong)
      return
    }
    setTake({ uri, seconds, bytes })
  }

  const start = async () => {
    setProblem(null)
    setTake(null)
    const permission = await requestRecordingPermissionsAsync()
    if (!permission.granted) {
      setProblem('Mikrofon izni verilmedi. Telefonun Ayarlar bölümünden S2000 Coaching için mikrofonu açabilirsin.')
      return
    }
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      limit.current = setTimeout(() => void stop(), MAX_VOICE_SECONDS * 1000)
    } catch (failure) {
      setProblem(failure instanceof Error ? failure.message : 'Kayıt başlatılamadı.')
    }
  }

  return (
    <View style={styles.recorder}>
      {state.isRecording ? (
        <>
          <Text style={styles.recording}>
            ● Kaydediliyor {clockText(state.durationMillis / 1000)} / {clockText(MAX_VOICE_SECONDS)}
          </Text>
          <Button label="Durdur" onPress={() => void stop()} />
        </>
      ) : take ? (
        <>
          <Body muted>Kaydın hazır ({clockText(take.seconds)}). Göndermeden önce dinleyebilirsin.</Body>
          <LocalPlayer uri={take.uri} />
          {error ? <ErrorText>Sesli mesaj gönderilemedi: {error}</ErrorText> : null}
          <Button label="Sesli mesajı gönder" busy={sending} onPress={() => onSend(take.uri, take.seconds, onClose)} />
          <Button label="Yeniden kaydet" variant="secondary" onPress={() => void start()} />
        </>
      ) : (
        <>
          <Body muted>En fazla {MAX_VOICE_SECONDS} saniye; süre dolunca kayıt kendiliğinden durur.</Body>
          <Button label="🎤 Kayda başla" onPress={() => void start()} />
        </>
      )}
      {problem ? <ErrorText>{problem}</ErrorText> : null}
      {state.isRecording ? null : <Button label="Vazgeç" variant="ghost" onPress={onClose} />}
    </View>
  )
}

/** Hearing the take back before it goes. */
function LocalPlayer({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri)
  const status = useAudioPlayerStatus(player)
  return (
    <Button
      label={status.playing ? 'Durdur' : '▶ Dinle'}
      variant="secondary"
      onPress={() => {
        if (status.playing) {
          player.pause()
          return
        }
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.1)) void player.seekTo(0)
        player.play()
      }}
    />
  )
}

const styles = StyleSheet.create({
  player: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minWidth: 170, paddingVertical: 2 },
  playButton: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  playIcon: { fontSize: 13, fontWeight: '900' },
  time: { fontSize: 14, fontWeight: '700' },
  note: { fontSize: 14, fontStyle: 'italic', lineHeight: 20 },
  recorder: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
  },
  recording: { color: colors.error, fontSize: 15, fontWeight: '800' },
})
