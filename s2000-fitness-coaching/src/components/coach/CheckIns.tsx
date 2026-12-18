import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import {
  useReplyToCheckIn,
  useStudentActivity,
  useStudentCheckIns,
  useStudentIntake,
  useStudentMeasurements,
  useStudentTrainingPlans,
  useStudentWorkouts,
} from '@/lib/coachQueries'
import { amountText, dayText } from '@/lib/dates'
import { colors, radius, space } from '@/lib/theme'
import { draftReply, summariseWeek, type WeekSummary } from '@/shared/weekSummary'
import { CHECK_IN_SCALES, type CheckIn } from '@/types/checkIn'

/**
 * The student's weekly check-ins, newest first, each with a box to answer (website: MemberCheckInsTab). Above the box,
 * the week in numbers and a button that turns them into a first draft of the reply. The numbers that are health data
 * (weight, food, steps) are only there with the student's consent.
 */
export function CheckIns({ memberId, consented }: { memberId: string; consented: boolean }) {
  const checkIns = useStudentCheckIns(memberId)
  const logs = useStudentWorkouts(memberId).data
  const plans = useStudentTrainingPlans(memberId).data
  const measurements = useStudentMeasurements(memberId, consented).data
  const intake = useStudentIntake(memberId, consented).data
  const activity = useStudentActivity(memberId, consented).data
  if (checkIns.isLoading) return <Loading />
  if (checkIns.isError) return <ErrorText>{checkIns.error.message}</ErrorText>
  const rows = [...(checkIns.data ?? [])].sort((a, b) => b.weekStart.localeCompare(a.weekStart))
  if (rows.length === 0) {
    return <Empty title="Henüz haftalık değerlendirme yok">Hatırlatma kendiliğinden gidiyor; istersen Mesaj bölümünden de sorabilirsin.</Empty>
  }
  const active = plans?.find((plan) => plan.active)
  const summaryOf = (weekStart: string): WeekSummary | null =>
    logs
      ? summariseWeek({
          weekStart,
          workoutDates: logs.map((log) => log.performedOn),
          plannedPerWeek: active ? active.days.length : null,
          measurements: measurements ?? [],
          intake: intake ?? [],
          activity: activity ?? [],
        })
      : null
  return (
    <View style={{ gap: space.md }}>
      {rows.map((checkIn) => (
        <CheckInCard key={checkIn.id} memberId={memberId} checkIn={checkIn} summary={summaryOf(checkIn.weekStart)} />
      ))}
    </View>
  )
}

function facts(summary: WeekSummary): string[] {
  return [
    summary.plannedPerWeek ? `${summary.workouts}/${summary.plannedPerWeek} antrenman` : `${summary.workouts} antrenman`,
    summary.weightKg != null
      ? `${amountText(summary.weightKg)} kg${summary.weightChangeKg != null ? ` (${summary.weightChangeKg > 0 ? '+' : ''}${amountText(summary.weightChangeKg)})` : ''}`
      : 'tartı yok',
    summary.foodDays > 0 ? `${summary.foodDays} gün yemek kaydı` : 'yemek kaydı yok',
    summary.averageSteps != null ? `ort. ${amountText(summary.averageSteps)} adım` : null,
    summary.cardioMinutes > 0 ? `${summary.cardioMinutes} dk kardiyo` : null,
  ].filter((fact): fact is string => fact !== null)
}

function CheckInCard({ memberId, checkIn, summary }: { memberId: string; checkIn: CheckIn; summary: WeekSummary | null }) {
  const reply = useReplyToCheckIn(memberId)
  const [text, setText] = useState(checkIn.coachReply ?? '')
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={[styles.title, { flex: 1 }]}>{dayText(checkIn.weekStart)} haftası</Text>
        <Text style={[styles.state, { color: checkIn.coachReply ? colors.success : colors.warning }]}>{checkIn.coachReply ? 'Yanıtlandı' : 'Yanıt bekliyor'}</Text>
      </View>
      <View style={styles.chips}>
        {CHECK_IN_SCALES.map((scale) => (
          <Text key={scale.key} style={styles.chip}>
            {scale.label} <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>{checkIn[scale.key]}/5</Text>
          </Text>
        ))}
        {checkIn.dietAdherencePercent !== null ? (
          <Text style={styles.chip}>
            Beslenmeye uyum <Text style={{ color: colors.textPrimary, fontWeight: '800' }}>%{checkIn.dietAdherencePercent}</Text>
          </Text>
        ) : null}
      </View>
      {checkIn.note ? <Body muted>{checkIn.note}</Body> : null}
      {summary ? (
        <View style={styles.chips}>
          {facts(summary).map((fact) => (
            <Text key={fact} style={styles.chip}>
              {fact}
            </Text>
          ))}
        </View>
      ) : null}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Yanıtın…"
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={4000}
        style={styles.input}
      />
      {reply.isError ? <ErrorText>{reply.error.message}</ErrorText> : null}
      <Button
        label={checkIn.coachReply ? 'Yanıtı güncelle' : 'Yanıtla'}
        busy={reply.isPending}
        disabled={text.trim() === ''}
        onPress={() => reply.mutate({ checkInId: checkIn.id, reply: text.trim() })}
      />
      {summary ? (
        <Button
          label="Özeti yanıta ekle"
          variant="secondary"
          onPress={() => setText((current) => (current.trim() ? `${draftReply(summary)}\n\n${current}` : `${draftReply(summary)}\n\n`))}
        />
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  state: { fontSize: 12, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    color: colors.textSecondary,
    fontSize: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  input: {
    minHeight: 90,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    padding: space.md,
    fontSize: 15,
    textAlignVertical: 'top',
  },
})
