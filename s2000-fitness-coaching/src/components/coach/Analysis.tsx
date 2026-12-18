import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Card, ErrorText, Loading } from '@/components/ui'
import { useStudentAnalysis } from '@/lib/coachQueries'
import { dayText } from '@/lib/dates'
import { colors, radius, space } from '@/lib/theme'
import { upper } from '@/lib/text'
import { PERIOD_LABELS, type BodyAnalysis } from '@/types/caseStudy'

/**
 * The student's body analysis (website: MemberAnalysisTab → AnalysisReport): trend weight, maintenance calories, how
 * food relates to weight, periods and the body-composition estimate. Only for the coach; the student does not see it.
 * The website's charts are left out (no chart package); every number and table they come from is here.
 */
export function Analysis({ memberId, consented }: { memberId: string; consented: boolean }) {
  const analysis = useStudentAnalysis(memberId, consented)
  if (analysis.isLoading) return <Loading />
  if (analysis.isError) return <ErrorText>Analiz yüklenemedi: {analysis.error.message}</ErrorText>
  if (!analysis.data) return null
  const data = analysis.data
  return (
    <View style={{ gap: space.lg }}>
      <Body muted>
        Bu analiz öğrencinin girdiği ölçüm ve yemek kayıtlarından hesaplanır; öğrenci bunu görmez. Her sayı yalnızca kapsadığı tarih
        aralığı için geçerlidir ve veri yetmediğinde sayı yerine nedeni yazılır. Kalori kaydı eksik günler olabileceğinden harcama tahmini
        yaklaşıktır.
      </Body>
      <Coverage data={data} />
      {data.caveats.length > 0 ? (
        <Block title="Veriyle ilgili uyarılar">
          {data.caveats.map((caveat, index) => (
            <Text key={index} style={styles.text}>
              • {caveat}
            </Text>
          ))}
        </Block>
      ) : null}
      {data.longTermPeriods.length > 0 ? (
        <Block title="Dönemler" note="Uzun kaydın tek yöne giden parçaları. Kalori verisi gerekmediği için tüm geçmişi kapsar.">
          {data.longTermPeriods.map((period) => (
            <Text key={period.start} style={styles.text}>
              {date(period.start)} – {date(period.end)} · {PERIOD_LABELS[period.label]} · {signed(period.weightChangeKg, 1)} kg
              {period.waistChangeCm === null ? '' : ` · bel ${signed(period.waistChangeCm, 1)} cm`}
              {period.waistPerKg === null ? '' : ` · ${signed(period.waistPerKg, 2)} cm/kg`}
            </Text>
          ))}
          <Text style={styles.note}>Bel / kilo oranı, alınan ya da verilen kilonun neyden oluştuğuna dair kaba bir göstergedir; ölçüm hatası payı yüksektir.</Text>
        </Block>
      ) : null}
      <Tdee data={data} />
      <CalorieRelation data={data} />
      <Buckets data={data} />
      {data.weeklyRows.length > 0 ? (
        <Block title="Haftalık tablo" note="En az 4 gün kayıt içeren haftalar; daha az kayıtlı haftalar çıkarıldı.">
          {data.weeklyRows.map((row) => (
            <View key={row.weekStart} style={styles.weekRow}>
              <Text style={styles.strong}>{date(row.weekStart)} · {row.intakeDaysLogged} gün</Text>
              <Text style={styles.text}>
                {round(row.avgCalories, 0)} kcal · P {round(row.avgProteinG, 0)} · K {round(row.avgCarbsG, 0)} · Y {round(row.avgFatG, 0)}
                {row.avgSodiumMg === null ? '' : ` · Na ${round(row.avgSodiumMg, 0)}`}
              </Text>
              <Text style={styles.text}>
                Trend kilo {round(row.trendWeightEnd, 2)} · Δ {row.trendWeightDelta === null ? '—' : signed(row.trendWeightDelta, 2)}
                {row.waistDelta === null ? '' : ` · Δ bel ${signed(row.waistDelta, 1)}`}
              </Text>
            </View>
          ))}
          <Text style={styles.note}>Δ yalnızca bir önceki haftayla karşılaştırılabildiğinde dolar; araya boş bir hafta girdiyse tire görünür.</Text>
        </Block>
      ) : null}
      {data.sodiumFinding.sampleSize ? (
        <Block title="Sodyum (ön bulgu)">
          <Stat term="Ertesi gün kilo ile ilişki" value={correlation(data.sodiumFinding.correlationWithNextDayWeight)} hint={`${data.sodiumFinding.sampleSize} eşleşen gün`} />
          <Text style={styles.note}>{data.sodiumFinding.note}</Text>
        </Block>
      ) : null}
      <Composition data={data} />
    </View>
  )
}

function Coverage({ data }: { data: BodyAnalysis }) {
  const coverage = data.coverage
  return (
    <Block title="Bu analiz neyi kapsıyor" note="Kalori bulguları beslenme kaydının olduğu dönemle sınırlıdır; kilo ve çevre ölçümü bulguları tüm kaydı kapsar.">
      <Stat
        term="Ölçüm (kilo / çevre)"
        value={coverage.measurementFirst ? `${date(coverage.measurementFirst)} – ${date(coverage.measurementLast)}` : 'Veri yok'}
        hint={`${coverage.measurementDays} gün kayıt`}
      />
      <Stat
        term="Beslenme kaydı"
        value={coverage.intakeFirst ? `${date(coverage.intakeFirst)} – ${date(coverage.intakeLast)}` : 'Veri yok'}
        hint={
          coverage.intakeDays === 0
            ? 'Kalori analizi yapılamaz'
            : `${coverage.intakeDays} gün kayıt${coverage.intakeMissingDays > 0 ? `, aralıkta ${coverage.intakeMissingDays} gün boş` : ''}`
        }
      />
      <Stat term="Sodyum" value={coverage.sodiumDays === 0 ? 'Veri yok' : `${coverage.sodiumDays} gün`} />
      <Stat
        term="Çevre ölçümü"
        value={[coverage.hasNeck ? 'boyun' : null, coverage.hasWaist ? 'bel' : null].filter(Boolean).join(', ') || 'Yok'}
        hint={coverage.hasNeck ? 'Navy formülü kullanılabilir' : 'Navy formülü için boyun gerekir'}
      />
    </Block>
  )
}

function Tdee({ data }: { data: BodyAnalysis }) {
  const windows = data.tdeeWindows
  if (windows.length === 0) {
    return (
      <Block title="Bakım kalorisi (TDEE)">
        <Text style={styles.text}>Bakım kalorisi hesaplanamadı: aynı döneme denk gelen kalori kaydı ve kilo ölçümü yeterli değil.</Text>
      </Block>
    )
  }
  const latest = windows[windows.length - 1]
  const values = windows.map((window) => window.estimatedTdee)
  return (
    <Block title="Bakım kalorisi (TDEE)" note="Her pencere: ortalama alım − (trend kilo değişimi × 7700 / gün sayısı).">
      <Stat term="Son pencere" value={`${Math.round(latest.estimatedTdee)} kcal`} hint={`${date(latest.windowStart)} – ${date(latest.windowEnd)} (${latest.days} gün)`} />
      <Stat term="Pencereler arası aralık" value={`${Math.round(Math.min(...values))} – ${Math.round(Math.max(...values))} kcal`} hint={`${windows.length} pencere`} />
      <Stat term="Son pencerede alım" value={`${Math.round(latest.avgCalories)} kcal`} hint={`trend kilo ${signed(latest.trendWeightChangeKg, 2)} kg`} />
      <Text style={styles.note}>Pencereler arasındaki yayılım tahminin kendi hata payıdır; tek bir rakam olarak okunmamalı.</Text>
    </Block>
  )
}

function CalorieRelation({ data }: { data: BodyAnalysis }) {
  const lag = data.lagFinding
  const weeks = data.weeklyRows.filter((row) => row.avgCalories !== null && row.trendWeightDelta !== null)
  return (
    <Block title="Kalori ve kilo değişimi" note="Haftalık ortalama alım, o haftanın trend kilo değişimine karşı.">
      {weeks.length === 0 ? (
        <Text style={styles.text}>Eşleşen haftalık veri yok: kalori kaydı ile kilo ölçümü aynı haftalara denk gelmiyor.</Text>
      ) : (
        <>
          <Stat term="Aynı hafta" value={correlation(lag.correlationSameWeek)} hint={lag.sampleSize ? `${lag.sampleSize} hafta` : undefined} />
          <Stat term="Sonraki hafta" value={correlation(lag.correlationNextWeek)} hint="Alımın tartıya gecikmeli yansıması" />
          <Stat term="Daha iyi uyan" value={lag.betterFit === null ? '—' : lag.betterFit === 'AYNI_HAFTA' ? 'Aynı hafta' : 'Sonraki hafta'} />
          <Text style={styles.note}>{lag.note}</Text>
        </>
      )}
    </Block>
  )
}

function Buckets({ data }: { data: BodyAnalysis }) {
  const buckets = data.calorieBuckets
  const flagged = buckets.filter((bucket) => bucket.gainedWithoutWaist)
  return (
    <Block title="Kalori aralıkları" note="Aralıklar bu kaydın kendi kalori dağılımından kesilir.">
      {buckets.length === 0 ? (
        <Text style={styles.text}>Kalori aralığı tablosu için yeterli hafta ya da kalori farkı yok (en az 4 hafta ve 100 kcal fark gerekir).</Text>
      ) : (
        <>
          {buckets.map((bucket) => (
            <Text key={bucket.label} style={[styles.text, bucket.gainedWithoutWaist && { color: colors.primary }]}>
              {bucket.label} · {bucket.weekCount} hafta · kilo {bucket.avgWeeklyWeightDelta === null ? '—' : `${signed(bucket.avgWeeklyWeightDelta, 2)} kg`} · bel{' '}
              {bucket.avgWeeklyWaistDelta === null ? '—' : `${signed(bucket.avgWeeklyWaistDelta, 2)} cm`}
            </Text>
          ))}
          <Text style={styles.note}>
            {flagged.length > 0
              ? `${flagged.map((bucket) => bucket.label).join(', ')} aralığında kilo arttı, bel ölçüsü artmadı: kilonun daha büyük bölümü yağ dışı kütleden gelmiş olabilir. ${flagged.map((bucket) => bucket.weekCount).join(' / ')} haftaya dayanıyor; bir eğilim değil, bir ipucu.`
              : 'Kilonun arttığı hâlde bel ölçüsünün artmadığı bir aralık bu veride görünmüyor.'}
          </Text>
        </>
      )}
    </Block>
  )
}

function Composition({ data }: { data: BodyAnalysis }) {
  const composition = data.bodyComposition
  return (
    <Block title="Yağ oranı ve kas kütlesi tahmini">
      {composition.bodyFatPercent === null ? (
        <Text style={styles.text}>{composition.note}</Text>
      ) : (
        <>
          <Stat term="Yağ oranı" value={`%${composition.bodyFatPercent.toFixed(1)} ± ${composition.uncertaintyPoints.toFixed(1)}`} hint={composition.method ?? undefined} />
          <Stat term="Yağsız kütle" value={`${composition.leanMassKg?.toFixed(1)} kg`} hint="Yağ olmayan her şey: kas, kemik, su" />
          <Stat term="Yağ kütlesi" value={`${composition.fatMassKg?.toFixed(1)} kg`} hint={composition.asOf ? date(composition.asOf) : undefined} />
          <Text style={styles.note}>{composition.note}</Text>
          <Text style={styles.note}>Kas kütlesi ayrıca hesaplanmaz; yağsız kütle aynı hata payını taşır. Mezura ile yağ oranı ölçülemez, yalnızca tahmin edilir.</Text>
        </>
      )}
    </Block>
  )
}

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.blockTitle}>{upper(title)}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </Card>
  )
}

function Stat({ term, value, hint }: { term: string; value: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.term}>{term}</Text>
      <Text style={styles.value}>{value}</Text>
      {hint ? <Text style={styles.note}>{hint}</Text> : null}
    </View>
  )
}

const date = (iso: string | null) => (iso ? dayText(iso.slice(0, 10)) : '—')
const signed = (value: number, decimals: number) => `${value > 0 ? '+' : ''}${value.toFixed(decimals)}`
const round = (value: number | null, decimals: number) => (value === null ? '—' : value.toFixed(decimals))
/** A correlation with no sample behind it is not reported as a number at all. */
const correlation = (value: number | null) => (value === null ? 'Yeterli veri yok' : value.toFixed(2))

const styles = StyleSheet.create({
  blockTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  text: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  strong: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  note: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  stat: { gap: 2, paddingVertical: space.xs, borderTopWidth: 1, borderTopColor: colors.border },
  term: { color: colors.textMuted, fontSize: 11, fontWeight: '800' },
  value: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  weekRow: { gap: 2, paddingVertical: space.xs, borderTopWidth: 1, borderTopColor: colors.border, borderRadius: radius.sm },
})
