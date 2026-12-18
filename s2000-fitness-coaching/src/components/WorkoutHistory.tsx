import { StyleSheet, View } from 'react-native'

import { confirmDelete, openLog } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Card, Empty, ErrorText, Eyebrow, Loading, TextLink } from '@/components/ui'
import { amountText, dayText, todayIso } from '@/lib/dates'
import { useDeleteWorkoutLog, useTrainingStats, useWorkoutLogs } from '@/lib/logQueries'
import { useOwnPlans, useTrainingPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { exercisesOf, formatMonth, groupByMonth, recentLogs, setText } from '@/shared/workoutStats'
import type { ExerciseStats, WorkoutLog } from '@/types/training'

/** How far back the list reaches; older sessions stay on the server for the coach and the charts (as on the website). */
const HISTORY_MONTHS = 3

/** "Geçmiş verilerim" for workouts: the last three months month by month, then records and next-session suggestions. */
export function WorkoutHistory() {
  const plan = useTrainingPlan()
  const own = useOwnPlans()
  const logs = useWorkoutLogs()
  const stats = useTrainingStats()
  const remove = useDeleteWorkoutLog()

  if (logs.isLoading || plan.isLoading) return <Loading />
  if (logs.isError) return <ErrorText>Geçmişin yüklenemedi: {logs.error.message}</ErrorText>

  // Only days of a programme the member is on can be opened again.
  const activeDayIds = new Set([...(plan.data?.days ?? []), ...(own.data ?? []).flatMap((entry) => entry.days)].map((day) => day.id))
  const all = logs.data ?? []
  const today = todayIso()
  const recent = recentLogs(all, today, HISTORY_MONTHS)
  const thisMonth = recent.filter((log) => log.performedOn.startsWith(today.slice(0, 7))).length
  const sets = recent.reduce((sum, log) => sum + log.sets.length, 0)

  const askDelete = (log: WorkoutLog) =>
    confirmDelete(
      'Antrenmanı sil',
      `${dayText(log.performedOn)} tarihli "${log.dayName}" antrenman kaydını silmek istediğine emin misin? Setleri de silinir.`,
      () => remove.mutate(log.id),
    )

  return (
    <View style={{ gap: space.lg }}>
      {recent.length === 0 ? (
        <Empty title={all.length > 0 ? `Son ${HISTORY_MONTHS} ayda kayıtlı antrenmanın yok` : 'Henüz kayıtlı antrenmanın yok'}>
          Planlarım'daki "Antrenmanı gir" ile bugünün antrenmanını gir.
        </Empty>
      ) : (
        <View style={styles.summary}>
          <Figure label={`Son ${HISTORY_MONTHS} ay`} value={String(recent.length)} unit="antrenman" />
          <Figure label="Bu ay" value={String(thisMonth)} unit="antrenman" />
          <Figure label="Toplam" value={amountText(sets)} unit="set" />
        </View>
      )}
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      {groupByMonth(recent).map(({ month, logs: monthLogs }) => (
        <View key={month} style={{ gap: space.md }}>
          <Eyebrow muted>{`${formatMonth(month)} · ${monthLogs.length} antrenman`}</Eyebrow>
          {monthLogs.map((log) => (
            <LogCard
              key={log.id}
              log={log}
              onEdit={activeDayIds.has(log.dayId) ? () => openLog('gir', 'antrenman', { gun: log.dayId, tarih: log.performedOn }) : undefined}
              onDelete={() => askDelete(log)}
            />
          ))}
        </View>
      ))}
      {all.length > recent.length ? <Body muted>Daha eski antrenmanların silinmedi; koçun görebilir ve ilerleme grafiklerinde kullanılır.</Body> : null}
      {stats.data && stats.data.exercises.length > 0 && recent.length > 0 ? <StatsList exercises={stats.data.exercises} /> : null}
    </View>
  )
}

function Figure({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{upper(label)}</Text>
      <Text style={styles.figureValue}>{value}</Text>
      <Text style={styles.figureUnit}>{unit}</Text>
    </View>
  )
}

function LogCard({ log, onEdit, onDelete }: { log: WorkoutLog; onEdit?: () => void; onDelete: () => void }) {
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.logHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.logTitle}>{log.dayName}</Text>
          <Text style={styles.muted}>{dayText(log.performedOn)}</Text>
        </View>
        {onEdit ? <TextLink label="Düzenle" onPress={onEdit} /> : null}
        <TextLink label="Sil" onPress={onDelete} />
      </View>
      {exercisesOf(log).map((exercise) => (
        <Text key={exercise.name} style={styles.line}>
          <Text style={{ fontWeight: '700' }}>{exercise.name}: </Text>
          {exercise.sets.map(setText).join(' · ')}
        </Text>
      ))}
      {log.note ? <Body muted>{log.note}</Body> : null}
      {log.coachReaction || log.coachComment ? (
        <View style={styles.reaction}>
          <Text style={styles.reactionLabel}>Koçun</Text>
          <Text style={[styles.line, { flex: 1 }]}>
            {log.coachReaction ? `${log.coachReaction} ` : ''}
            {log.coachComment ?? ''}
          </Text>
        </View>
      ) : null}
    </Card>
  )
}

/** Best estimated one-rep max per exercise and what the server suggests for the next session. */
function StatsList({ exercises }: { exercises: ExerciseStats[] }) {
  return (
    <View style={{ gap: space.md }}>
      <Eyebrow>Rekorlar ve öneriler</Eyebrow>
      {exercises.map((exercise) => (
        <Card key={exercise.exerciseId} style={{ gap: space.xs }}>
          <View style={styles.logHead}>
            <Text style={[styles.logTitle, { flex: 1 }]}>{exercise.name}</Text>
            {exercise.newRecordInLastSession ? <Text style={styles.record}>Yeni rekor</Text> : null}
          </View>
          <Text style={styles.muted}>
            {exercise.sessions} seans
            {exercise.best
              ? ` · en iyi: ${exercise.best.reps} × ${amountText(exercise.best.weightKg)} kg (tahmini 1TM ${amountText(exercise.best.estimatedOneRepMaxKg)} kg)`
              : ''}
          </Text>
          {exercise.suggestion.kind !== 'INSUFFICIENT' ? <Text style={styles.line}>{exercise.suggestion.text}</Text> : null}
        </Card>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', gap: space.sm },
  figure: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  figureLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  figureValue: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
  figureUnit: { color: colors.textSecondary, fontSize: 12 },
  logHead: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  logTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  line: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  reaction: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md },
  reactionLabel: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  record: { color: colors.success, fontSize: 12, fontWeight: '800' },
})
