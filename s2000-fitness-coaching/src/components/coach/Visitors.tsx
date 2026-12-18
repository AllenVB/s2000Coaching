import { useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Svg, { Rect } from 'react-native-svg'

import { Text } from '@/components/Text'
import { Body, Card, ErrorText, Eyebrow, Loading, Segmented } from '@/components/ui'
import { dayText } from '@/lib/dates'
import { useAnalytics, type Count } from '@/lib/siteQueries'
import { colors, space } from '@/lib/theme'

const PERIODS = ['7', '30', '90'] as const
const DEVICE_LABELS: Record<string, string> = { MOBILE: 'Telefon', TABLET: 'Tablet', DESKTOP: 'Bilgisayar' }
const number = new Intl.NumberFormat('tr-TR')

function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['tr'], { type: 'region' }).of(code) ?? code
  } catch {
    return code
  }
}

/**
 * "Ziyaretçiler" (website: VisitorsPage): who comes to the public site and from where, counted without cookies or
 * IP addresses. The website's sales funnel and its list of buyers are left out (no sales in the app).
 */
export function Visitors() {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('30')
  const summary = useAnalytics(Number(period))
  const data = summary.data
  return (
    <View style={{ gap: space.lg }}>
      <Segmented options={PERIODS.map((value) => ({ value, label: `${value} gün` }))} value={period} onChange={setPeriod} />
      {summary.isLoading ? <Loading /> : null}
      {summary.isError ? <ErrorText>{summary.error.message}</ErrorText> : null}
      {data ? (
        <>
          <View style={styles.stats}>
            <Stat label="Ziyaretçi" value={data.totals.visitors} hint="Her gün bir kez sayılır" />
            <Stat label="Ziyaret" value={data.totals.visits} hint="Siteye her geliş" />
            <Stat label="Sayfa" value={data.totals.pageViews} hint="Açılan her sayfa" />
          </View>
          <Daily days={data.daily} />
          <CountList title="En çok bakılan sayfalar" rows={data.pages} />
          <CountList title="Nereden geliyorlar" rows={data.sources} empty="Henüz ziyaret yok." />
          <CountList
            title="Ülkeler"
            rows={data.countries.map((row) => ({ ...row, label: countryName(row.label) }))}
            empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı.'}
          />
          <CountList title="Şehirler" rows={data.cities} empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı.'} />
          <CountList title="Cihaz" rows={data.devices.map((row) => ({ ...row, label: DEVICE_LABELS[row.label] ?? row.label }))} />
          <CountList title="Tarayıcı" rows={data.browsers} />
          <Card style={{ gap: space.sm }}>
            <Eyebrow muted>Nasıl sayılıyor</Eyebrow>
            <Body muted>
              Ziyaretçi bir kimlik değil; her gün değişen, geri çözülemeyen bir değer. Aynı kişi ertesi gün yeni biri gibi sayılır. Çerez yok, IP
              adresi saklanmıyor.
            </Body>
            <Body muted>Sadece herkese açık sayfalar sayılır. Üye ve yönetim alanı hiç ölçülmez. İzlenmek istemeyenler (Do Not Track) ve botlar sayılmaz.</Body>
            <Body muted>
              {data.geoAvailable || data.geoSource
                ? 'Konum, sunucudaki IP-şehir dosyasından okunuyor; IP adresi hiçbir yere gönderilmiyor ve saklanmıyor.'
                : 'Konum şu an kapalı: sunucuda IP-şehir dosyası kurulu değil.'}
            </Body>
            <Body muted>Ölçümler 400 gün sonra silinir.</Body>
            {data.geoSource === 'DB-IP' ? <Body muted>IP Geolocation by DB-IP</Body> : null}
            {data.geoSource === 'MaxMind' ? <Body muted>Bu ürün, MaxMind tarafından oluşturulan GeoLite2 verisini içerir (www.maxmind.com).</Body> : null}
          </Card>
        </>
      ) : null}
    </View>
  )
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card style={styles.stat}>
      <Text style={styles.statValue}>{number.format(value)}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.hint}>{hint}</Text>
    </Card>
  )
}

/** Visitors a day as bars, as the website's chart draws them. */
function Daily({ days }: { days: { date: string; visitors: number }[] }) {
  const { width } = useWindowDimensions()
  if (days.length === 0) return null
  const chartWidth = Math.min(width, 720) - space.lg * 2 - space.lg * 2 - 2
  const height = 120
  const max = Math.max(1, ...days.map((day) => day.visitors))
  const slot = chartWidth / days.length
  const bar = Math.max(1, slot - Math.min(4, slot * 0.25))
  const peak = days.reduce((best, day) => (day.visitors > best.visitors ? day : best), days[0])
  return (
    <Card style={{ gap: space.sm }}>
      <Eyebrow muted>Günlük ziyaretçi</Eyebrow>
      <Svg width={chartWidth} height={height} accessibilityLabel={`Günlük ziyaretçi sayısı. En yüksek gün ${max} ziyaretçi.`}>
        {days.map((day, index) => {
          const h = Math.max(day.visitors > 0 ? 2 : 0, (day.visitors / max) * (height - 4))
          return <Rect key={day.date} x={index * slot} y={height - h} width={bar} height={h} rx={Math.min(3, bar / 2)} fill={colors.primary} opacity={0.85} />
        })}
      </Svg>
      <View style={styles.axis}>
        <Text style={styles.hint}>{dayText(days[0].date)}</Text>
        <Text style={styles.hint}>{dayText(days[days.length - 1].date)}</Text>
      </View>
      <Text style={styles.hint}>
        En yüksek: {dayText(peak.date)}, {number.format(peak.visitors)} ziyaretçi
      </Text>
    </Card>
  )
}

function CountList({ title, rows, empty = 'Veri yok.' }: { title: string; rows: Count[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((row) => row.count))
  return (
    <Card style={{ gap: space.sm }}>
      <Eyebrow muted>{title}</Eyebrow>
      {rows.length === 0 ? <Body muted>{empty}</Body> : null}
      {rows.map((row) => (
        <View key={row.label} style={{ gap: 4 }}>
          <View style={styles.countHead}>
            <Text numberOfLines={1} style={[styles.countLabel, { flex: 1 }]}>
              {row.label}
            </Text>
            <Text style={styles.countValue}>{number.format(row.count)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(row.count / max) * 100}%` }]} />
          </View>
        </View>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.sm },
  stat: { flex: 1, padding: space.md, gap: 2 },
  statValue: { color: colors.textPrimary, fontFamily: 'display', fontSize: 22, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  hint: { color: colors.textMuted, fontSize: 11 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  countHead: { flexDirection: 'row', gap: space.md },
  countLabel: { color: colors.textSecondary, fontSize: 13 },
  countValue: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.surfaceHigh, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
})
