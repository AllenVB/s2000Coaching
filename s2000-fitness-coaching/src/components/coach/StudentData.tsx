import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { LineChart } from '@/components/LineChart'
import { Text, TextInput } from '@/components/Text'
import { Body, Card, Empty, ErrorText, Eyebrow, Loading, TextLink } from '@/components/ui'
import {
  useStudent,
  useStudentActivity,
  useStudentCheckIns,
  useStudentIntake,
  useStudentMeasurements,
  useStudentNutritionPlans,
  useStudentRecords,
} from '@/lib/coachQueries'
import { useStudents } from '@/lib/queries'
import { changeOf, metricsOf, valueText, type Metric } from '@/lib/studentData'
import { fold } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { formatMemberNumber, type Member } from '@/types/member'

/**
 * "Toplu veriler" (website: MemberDataPage): pick a student, see every figure they entered, monthly, weekly and daily,
 * and draw any of them over time with "Grafik". Body fat, lean mass, FFMI and the shoulder/waist ratio are estimates
 * from the monthly tape figures. Health data: only for a student who gave the consent.
 */
export function StudentData() {
  const [picked, setPicked] = useState<string | null>(null)
  if (picked) return <MemberData memberId={picked} onBack={() => setPicked(null)} />
  return <StudentPicker onPick={setPicked} />
}

function StudentPicker({ onPick }: { onPick: (id: string) => void }) {
  const students = useStudents()
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const needle = fold(query.trim())
    const list = students.data ?? []
    return needle ? list.filter((member) => fold(`${member.fullName} ${member.email} ${member.memberNumber}`).includes(needle)) : list
  }, [students.data, query])
  return (
    <View style={{ gap: space.md }}>
      <Body muted>Öğrencinin haftalık ve aylık girdiği verileri incele; istediğin değerin yanındaki Grafik düğmesiyle zaman içindeki değişimini çiz.</Body>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Öğrenci ara"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Öğrenci ara"
        autoCapitalize="none"
        style={styles.search}
      />
      {students.isLoading ? <Loading /> : null}
      {students.isError ? <ErrorText>{students.error.message}</ErrorText> : null}
      {shown.map((member) => (
        <Pressable key={member.id} onPress={() => onPick(member.id)} accessibilityRole="button" style={styles.pick}>
          <Text style={[styles.name, { flex: 1 }]}>{member.fullName}</Text>
          <Text style={styles.muted}>{member.healthDataConsentAt ? formatMemberNumber(member.memberNumber) : 'Rıza yok'}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function MemberData({ memberId, onBack }: { memberId: string; onBack: () => void }) {
  const student = useStudent(memberId)
  const member = student.data
  return (
    <View style={{ gap: space.md }}>
      <TextLink label="← Öğrenciler" onPress={onBack} />
      {student.isLoading ? <Loading /> : null}
      {student.isError ? <ErrorText>{student.error.message}</ErrorText> : null}
      {member ? (
        member.healthDataConsentAt ? (
          <Figures member={member} />
        ) : (
          <Empty title={member.fullName}>Öğrenci sağlık verisi rızası vermediği için ölçü, beslenme ve kardiyo verileri gösterilmez.</Empty>
        )
      ) : null}
    </View>
  )
}

function Figures({ member }: { member: Member }) {
  const records = useStudentRecords(member.id, true)
  const measurements = useStudentMeasurements(member.id, true)
  const checkIns = useStudentCheckIns(member.id)
  const activity = useStudentActivity(member.id, true)
  const intakes = useStudentIntake(member.id, true)
  const plans = useStudentNutritionPlans(member.id)
  const [shown, setShown] = useState<Set<string>>(new Set())
  const loading = [records, measurements, checkIns, activity, intakes].some((query) => query.isLoading)
  const metrics = useMemo(
    () =>
      metricsOf({
        gender: member.gender,
        heightCm: member.heightCm,
        records: records.data ?? [],
        measurements: measurements.data ?? [],
        checkIns: checkIns.data ?? [],
        activity: activity.data ?? [],
        intakes: intakes.data ?? [],
        activePlan: plans.data?.find((plan) => plan.active) ?? null,
      }),
    [member, records.data, measurements.data, checkIns.data, activity.data, intakes.data, plans.data],
  )
  const toggle = (key: string) =>
    setShown((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const canEstimate = member.gender === 'MALE' || member.gender === 'FEMALE'
  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.head}>
        <Text style={[styles.title, { flex: 1 }]}>{member.fullName}</Text>
        <TextLink label="Öğrenci dosyası →" onPress={() => router.push(`/ogrenci/${member.id}`)} />
      </View>
      {loading ? <Loading /> : null}
      {(['Aylık', 'Haftalık', 'Günlük'] as const).map((group) => (
        <Card key={group} style={{ gap: space.sm }}>
          <Eyebrow>{group}</Eyebrow>
          {group === 'Aylık' && !canEstimate ? <Body muted>Cinsiyet girilmediği için yağ oranı ve yağsız kütle tahmin edilemez.</Body> : null}
          {metrics
            .filter((metric) => metric.group === group)
            .map((metric) => (
              <MetricRow key={metric.key} metric={metric} open={shown.has(metric.key)} onToggle={() => toggle(metric.key)} />
            ))}
        </Card>
      ))}
    </View>
  )
}

function MetricRow({ metric, open, onToggle }: { metric: Metric; open: boolean; onToggle: () => void }) {
  const summary = changeOf(metric)
  const unit = metric.unit ? ` ${metric.unit}` : ''
  return (
    <View style={styles.metric}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.label}>
            {metric.label}
            {metric.estimate ? <Text style={styles.muted}> · tahmin</Text> : null}
          </Text>
          <Text style={styles.muted}>
            {summary
              ? `${valueText(summary.last, metric.decimals)}${unit}${summary.change !== null ? ` · ${summary.change > 0 ? '+' : ''}${valueText(summary.change, metric.decimals)}` : ''} · ${metric.points.length} kayıt`
              : 'Kayıt yok'}
          </Text>
        </View>
        {metric.points.length > 0 ? <TextLink label={open ? 'Kapat' : 'Grafik'} onPress={onToggle} /> : null}
      </View>
      {open ? <LineChart points={metric.points} unit={metric.unit} decimals={metric.decimals} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  search: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  label: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: 12 },
  metric: { gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
})
