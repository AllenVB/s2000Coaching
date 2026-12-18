import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Card, Eyebrow, Row } from '@/components/ui'
import { amountText, dayText } from '@/lib/dates'
import { API_BASE_URL } from '@/lib/client'
import { derivedRows } from '@/lib/records'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatChange, shortDate, summaryOf, trendsOf, type FigureTrend, type Verdict } from '@/shared/monthlyTrend'
import { PHOTO_POSES, type MemberGender, type ProgressPhoto } from '@/types/member'
import { FIGURES, formatDay, type MonthlyRecord } from '@/types/monthlyRecord'

/** Shared by the member's Ölçümler and the coach's view of a student. */

const VERDICT_COLOR: Record<Verdict, string> = {
  better: colors.success,
  worse: colors.warning,
  steady: colors.textSecondary,
  neutral: colors.textPrimary,
}

/** What follows from a table (BMI, body-fat estimate …), with the note that the estimate is not a measurement. */
export function DerivedBlock({ record, gender, heightCm }: { record: MonthlyRecord; gender: MemberGender | null; heightCm: number | null }) {
  return (
    <View style={styles.derived}>
      <Text style={styles.derivedTitle}>{upper('Otomatik hesaplanan değerler')}</Text>
      {derivedRows(record, gender, heightCm).map(([label, value]) => (
        <Row key={label} label={label} value={value ?? '—'} />
      ))}
      <Text style={styles.small}>
        Yağ oranı boy, boyun ve bel (kadınlarda kalça) ölçünden tahmin edilir; yağsız kütle ve FFMI buna dayanır. Ölçüm cihazı değildir,
        birkaç puan sapabilir.
      </Text>
    </View>
  )
}

/** One saved table: the figures, then the derived values. */
export function RecordCard({ record, gender, heightCm }: { record: MonthlyRecord; gender: MemberGender | null; heightCm: number | null }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.cardTitle}>{formatDay(record.recordedOn)}</Text>
      {FIGURES.map((figure) => {
        const value = record[figure.key]
        return <Row key={figure.key} label={figure.label} value={value === null ? '—' : `${amountText(value)} ${figure.unit}`} />
      })}
      <DerivedBlock record={record} gender={gender} heightCm={heightCm} />
    </Card>
  )
}

/**
 * Each figure over the days it was taken: the latest value, the change since the table before (green when it is the
 * way nearly everyone wants it, amber the other way, no colour where it depends on the goal), and the points as bars.
 */
export function Trends({ records }: { records: MonthlyRecord[] }) {
  const trends = trendsOf(records)
  if (trends.length === 0) return null
  const summary = summaryOf(trends)
  const moved = summary.better + summary.worse + summary.steady + summary.neutral
  return (
    <View style={{ gap: space.md }}>
      <Eyebrow>Gelişimin</Eyebrow>
      {moved > 0 ? (
        <Body muted>
          Son ölçüye göre {summary.better} ölçü iyileşti, {summary.worse} ölçü geriledi, {summary.steady} ölçü aynı kaldı.
        </Body>
      ) : (
        <Body muted>Gelişim, ikinci ölçünü girdiğinde burada görünür.</Body>
      )}
      {trends.map((trend) => (
        <TrendCard key={trend.key} trend={trend} />
      ))}
    </View>
  )
}

function TrendCard({ trend }: { trend: FigureTrend }) {
  const points = trend.points.slice(-12)
  const low = Math.min(...points.map((point) => point.value))
  const high = Math.max(...points.map((point) => point.value))
  const span = high - low || 1
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.trendHead}>
        <Text style={[styles.cardTitle, { flex: 1 }]}>{trend.label}</Text>
        <Text style={styles.latest}>
          {amountText(trend.latest.value)} {trend.unit}
        </Text>
      </View>
      {trend.change !== null ? (
        <Text style={[styles.small, { color: VERDICT_COLOR[trend.verdict ?? 'neutral'] }]}>
          Öncekine göre {formatChange(trend.change)} {trend.unit}
          {trend.sinceFirst !== null ? ` · ilk ölçüden bu yana ${formatChange(trend.sinceFirst)} ${trend.unit}` : ''}
        </Text>
      ) : (
        <Text style={styles.small}>İlk ölçün: {shortDate(trend.latest.date)}</Text>
      )}
      {points.length > 1 ? (
        <View style={styles.chart} accessible accessibilityLabel={`${trend.label}: ${points.map((point) => `${shortDate(point.date)} ${amountText(point.value)}`).join(', ')}`}>
          {points.map((point) => (
            <View key={point.date} style={styles.column}>
              <View style={[styles.bar, { height: 8 + ((point.value - low) / span) * 48 }]} />
              <Text style={styles.axis}>{shortDate(point.date)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  )
}

/**
 * Progress photos as the coach and the member see them, newest day first, each fetched with the session's token (the
 * files are never public). `contentPath` says where one photo's bytes are: the member's or the coach's address.
 */
export function PhotoGrid({ photos, token, contentPath }: { photos: ProgressPhoto[]; token: string; contentPath: (id: string) => string }) {
  const days = [...new Set(photos.map((photo) => photo.takenOn))].sort((a, b) => b.localeCompare(a))
  return (
    <View style={{ gap: space.lg }}>
      {days.map((day) => (
        <View key={day} style={{ gap: space.sm }}>
          <Eyebrow muted>{dayText(day)}</Eyebrow>
          <View style={styles.grid}>
            {photos
              .filter((photo) => photo.takenOn === day)
              .map((photo) => (
                <Photo key={photo.id} photo={photo} uri={`${API_BASE_URL}${contentPath(photo.id)}`} token={token} />
              ))}
          </View>
        </View>
      ))}
    </View>
  )
}

function Photo({ photo, uri, token }: { photo: ProgressPhoto; uri: string; token: string }) {
  const [failed, setFailed] = useState(false)
  const pose = PHOTO_POSES.find((entry) => entry.value === photo.pose)?.label ?? photo.pose
  return (
    <View style={styles.photo}>
      {failed ? (
        <View style={[styles.photoImage, styles.photoMissing]}>
          <Text style={styles.small}>Yüklenemedi</Text>
        </View>
      ) : (
        <Image
          source={{ uri, headers: { Authorization: `Bearer ${token}` } }}
          onError={() => setFailed(true)}
          resizeMode="cover"
          accessibilityLabel={`${pose}, ${dayText(photo.takenOn)}`}
          style={styles.photoImage}
        />
      )}
      <Text style={styles.small} numberOfLines={2}>
        {pose}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  derived: { gap: space.xs, marginTop: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.border },
  derivedTitle: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: space.xs },
  small: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  trendHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  latest: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 80, paddingTop: space.xs },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: '70%', maxWidth: 18, borderRadius: 4, backgroundColor: colors.primary },
  axis: { color: colors.textMuted, fontSize: 9 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  photo: { width: '31%', gap: 4 },
  photoImage: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.sm, backgroundColor: colors.surfaceHigh },
  photoMissing: { alignItems: 'center', justifyContent: 'center' },
})
