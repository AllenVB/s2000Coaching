import { useEffect, useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Vibration, View } from 'react-native'

import { Text } from '@/components/Text'
import { TextLink } from '@/components/ui'
import { amountText } from '@/lib/dates'
import { API_BASE_URL } from '@/lib/client'
import { restText } from '@/lib/plan'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { exerciseProgress } from '@/shared/exerciseProgress'
import type { Exercise, WeightEntry } from '@/types/training'

/**
 * The rest between sets, counted down on a tap; the phone vibrates when it is over. Tapping again stops it. It runs
 * only while the screen is open (no background timer, no notification permission needed).
 */
export function RestTimer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState<number | null>(null)

  useEffect(() => {
    if (left === null) return
    if (left <= 0) {
      Vibration.vibrate([0, 300, 150, 300])
      const reset = setTimeout(() => setLeft(null), 1500)
      return () => clearTimeout(reset)
    }
    const tick = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(tick)
  }, [left])

  const running = left !== null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={running ? 'Dinlenme sayacını durdur' : `${restText(seconds)} dinlenme sayacını başlat`}
      onPress={() => setLeft(running ? null : seconds)}
      style={({ pressed }) => [styles.timer, running && styles.timerOn, pressed && { opacity: 0.85 }]}
    >
      <Text style={styles.timerLabel}>{upper('Dinlenme')}</Text>
      <Text style={[styles.timerValue, running && { color: colors.canvas }]}>
        {running ? (left > 0 ? clock(left) : 'Bitti') : `▶ ${restText(seconds)}`}
      </Text>
    </Pressable>
  )
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** How the top weight of the exercise moved over the member's last sessions, as small bars and one line of text. */
export function ExerciseProgressBars({ history }: { history: WeightEntry[] | undefined }) {
  const progress = exerciseProgress(history)
  if (!progress) return null
  const low = Math.min(...progress.points.map((point) => point.weight))
  const span = progress.best - low || 1
  return (
    <View style={{ gap: space.xs }}>
      <View style={styles.bars} accessible accessibilityLabel={`Son ${progress.points.length} seansta en yüksek kilo ${amountText(progress.first)} kg'dan ${amountText(progress.last)} kg'a`}>
        {progress.points.map((point) => (
          <View key={point.session} style={[styles.bar, { height: 6 + ((point.weight - low) / span) * 22 }, point.weight === progress.best && { backgroundColor: colors.primary }]} />
        ))}
      </View>
      <Text style={styles.progressText}>
        Son {progress.points.length} seans: {amountText(progress.first)} → {amountText(progress.last)} kg
        {progress.change !== 0 ? ` (${progress.change > 0 ? '+' : ''}${amountText(progress.change)})` : ''} · en iyi {amountText(progress.best)} kg
      </Text>
    </View>
  )
}

/**
 * The coach's demonstration image (fetched with the member's token, as the website does) and a link to the video. The
 * video opens in YouTube, built from the stored id only; an older non-YouTube link opens as it is if it is http(s).
 */
export function ExerciseMedia({ exercise, token }: { exercise: Exercise; token: string | null }) {
  const [imageFailed, setImageFailed] = useState(false)
  const videoUrl = exercise.video
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(exercise.video.id)}${exercise.video.startSeconds ? `&t=${exercise.video.startSeconds}s` : ''}`
    : exercise.videoUrl && /^https?:\/\//i.test(exercise.videoUrl)
      ? exercise.videoUrl
      : null
  const imageUri =
    exercise.hasImage && token && !imageFailed
      ? `${API_BASE_URL}/api/member/exercises/${exercise.id}/image?v=${encodeURIComponent(exercise.imageUpdatedAt ?? '')}`
      : null
  if (!videoUrl && !imageUri) return null
  return (
    <View style={{ gap: space.sm }}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri, headers: { Authorization: `Bearer ${token}` } }}
          onError={() => setImageFailed(true)}
          resizeMode="contain"
          accessibilityLabel={`${exercise.name} hareketinin görseli`}
          style={styles.image}
        />
      ) : null}
      {videoUrl ? <TextLink label="Nasıl yapılır? Videoyu izle" onPress={() => void Linking.openURL(videoUrl)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  timer: { alignItems: 'flex-end', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: colors.border },
  timerOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  timerLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  timerValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 28 },
  bar: { width: 10, borderRadius: 3, backgroundColor: colors.surfaceHigh },
  progressText: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  image: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.canvas },
})
