import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { ChipRow, DateChips, Notice, NumberBox } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, Empty, ErrorText, Loading } from '@/components/ui'
import { dayText, shortDayText, todayIso } from '@/lib/dates'
import { useSaveWorkoutLog, useWorkoutLogs } from '@/lib/logQueries'
import { copyWeights, seedCells, workoutInput, type WorkoutCells } from '@/lib/logs'
import { useOwnPlans, useTrainingPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { setToneOf } from '@/shared/setTone'
import { previousSets, setText, suggestedDayId } from '@/shared/workoutStats'
import { clusterText, dropText, setTypeName, supersetLabels, type PlanDay, type TrainingPlan, type WorkoutLog } from '@/types/training'

const TONE_COLOR = { soft: '#f2b393', work: colors.primary, hard: colors.primaryDeep } as const

/**
 * "Antrenmanı gir": the member picks the date and the day, then writes each set's weight and reps (website:
 * WorkoutTableLogger). A day and date that already has a session opens with it, to correct.
 */
export function WorkoutEntry({ initialDayId, initialDate }: { initialDayId?: string; initialDate?: string }) {
  const coach = useTrainingPlan()
  const own = useOwnPlans()
  const logs = useWorkoutLogs()
  const [date, setDate] = useState(initialDate ?? todayIso())
  const [chosenDayId, setChosenDayId] = useState<string | undefined>(initialDayId)

  if (coach.isLoading || own.isLoading || logs.isLoading) return <Loading />
  if (logs.isError) return <ErrorText>{logs.error.message}</ErrorText>

  // The coach's programme first, then the member's own; only those with days can be logged.
  const plans = [coach.data, ...(own.data ?? [])].filter((plan): plan is TrainingPlan => Boolean(plan && plan.days.length > 0))
  if (plans.length === 0) {
    return <Empty title="Antrenman programın hazırlanıyor">Koçun programını atadığında tekrar ve kilolarını buraya girebileceksin.</Empty>
  }
  const plan = plans.find((candidate) => candidate.days.some((day) => day.id === chosenDayId)) ?? plans[0]
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const dayId =
    (chosenDayId && days.some((day) => day.id === chosenDayId) ? chosenDayId : null) ??
    suggestedDayId(days.map((day) => day.id), logs.data ?? [], date) ??
    days[0].id
  const day = days.find((candidate) => candidate.id === dayId) ?? days[0]
  const existing = logs.data?.find((log) => log.dayId === day.id && log.performedOn === date)

  return (
    <View style={{ gap: space.lg }}>
      <DateChips value={date} onChange={setDate} />
      {plans.length > 1 ? (
        <ChipRow label="Program">
          {plans.map((candidate) => (
            <Chip
              key={candidate.id}
              label={candidate.id === coach.data?.id ? 'Koçumun programı' : candidate.name}
              selected={candidate.id === plan.id}
              onPress={() => setChosenDayId([...candidate.days].sort((a, b) => a.dayOrder - b.dayOrder)[0]?.id)}
            />
          ))}
        </ChipRow>
      ) : null}
      <ChipRow label="Gün">
        {days.map((candidate) => (
          <Chip key={candidate.id} label={candidate.name} selected={candidate.id === day.id} onPress={() => setChosenDayId(candidate.id)} />
        ))}
      </ChipRow>
      {existing ? (
        <Notice tone="warning">{dayText(date)} tarihinde bu gün için kayıtlı bir antrenmanın var; değerler onunla dolu, kaydedersen güncellenir.</Notice>
      ) : null}
      {/* Keyed on the day and date, so another one starts from its own values. */}
      <WorkoutTable key={`${day.id}|${date}`} day={day} date={date} existing={existing} logs={logs.data ?? []} />
    </View>
  )
}

function WorkoutTable({ day, date, existing, logs }: { day: PlanDay; date: string; existing: WorkoutLog | undefined; logs: WorkoutLog[] }) {
  const save = useSaveWorkoutLog()
  const [cells, setCells] = useState<WorkoutCells>(() => seedCells(day, existing))
  const [error, setError] = useState<string | null>(null)
  const exercises = useMemo(() => [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder), [day])
  const supersets = useMemo(() => supersetLabels(exercises), [exercises])
  const previous = useMemo(
    () => new Map(exercises.map((item) => [item.id, previousSets(logs, { planExerciseId: item.id, name: item.exercise.name }, date)])),
    [exercises, logs, date],
  )

  if (exercises.length === 0) return <Empty title="Bu güne henüz egzersiz eklenmedi" />

  const change = (exerciseId: string, index: number, patch: Partial<WorkoutCells[string][number]>) =>
    setCells((current) => ({
      ...current,
      [exerciseId]: current[exerciseId].map((cell, at) => (at === index ? { ...cell, ...patch } : cell)),
    }))

  const submit = () => {
    setError(null)
    const result = workoutInput(day, cells, date, existing?.note ?? null)
    if ('error' in result) {
      setError(result.error)
      return
    }
    save.mutate(result.input)
  }

  return (
    <View style={{ gap: space.md }}>
      {exercises.map((item) => {
        const last = previous.get(item.id) ?? null
        const lastWeights: (number | null)[] = []
        for (const set of last?.sets ?? []) lastWeights[set.setNumber - 1] = set.weightKg
        return (
          <Card key={item.id} style={{ gap: space.md }}>
            <View style={styles.head}>
              {supersets.get(item.id) ? (
                <View style={styles.superset}>
                  <Text style={styles.supersetText}>{supersets.get(item.id)}</Text>
                </View>
              ) : null}
              <Text style={styles.name}>{item.exercise.name}</Text>
            </View>
            {(item.clusters ?? []).map((cluster) => (
              <Body key={`${cluster.fromSet}-${cluster.toSet}`} muted>
                {clusterText(cluster)}.
              </Body>
            ))}
            {last ? (
              <View style={{ gap: space.xs }}>
                <Text style={styles.last}>
                  <Text style={{ fontWeight: '700' }}>Geçen sefer · {shortDayText(last.performedOn)}: </Text>
                  {last.sets.map(setText).join(' · ')}
                </Text>
                {last.sets.some((set) => set.weightKg != null) ? (
                  <Text
                    accessibilityRole="button"
                    style={styles.copy}
                    onPress={() => setCells((current) => ({ ...current, [item.id]: copyWeights(current[item.id], lastWeights) }))}
                  >
                    {upper('Kiloları aktar')}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <View style={styles.setHead}>
              <Text style={[styles.columnLabel, { flex: 1 }]}>{upper('Set')}</Text>
              <Text style={[styles.columnLabel, styles.column]}>{upper('Kilo')}</Text>
              <Text style={[styles.columnLabel, styles.column]}>{upper('Tekrar')}</Text>
            </View>
            {(cells[item.id] ?? []).map((cell, index) => {
              const kind = item.setTypes?.[index]
              const drop = item.drops?.[index]
              const lastWeight = lastWeights[index]
              return (
                <View key={index} style={{ gap: space.xs }}>
                  <View style={styles.setRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.setLabel}>{index + 1}. set</Text>
                      <Text style={[styles.kind, { color: TONE_COLOR[setToneOf(kind)] }]}>{setTypeName(kind)}</Text>
                    </View>
                    <NumberBox
                      width={92}
                      unit="kg"
                      decimal
                      value={cell.weightKg}
                      onChange={(value) => change(item.id, index, { weightKg: value })}
                      placeholder={lastWeight != null ? String(lastWeight).replace('.', ',') : '—'}
                      label={`${item.exercise.name} ${index + 1}. set kilo`}
                    />
                    <NumberBox
                      width={92}
                      unit="tkr"
                      value={cell.reps}
                      onChange={(value) => change(item.id, index, { reps: value })}
                      placeholder={item.setReps?.[index] || item.reps}
                      label={`${item.exercise.name} ${index + 1}. set tekrar`}
                    />
                  </View>
                  {drop ? <Text style={styles.drop}>↳ {dropText(drop)}</Text> : null}
                </View>
              )
            })}
          </Card>
        )
      })}
      <Body muted>Soluk sayılar: kiloda geçen seferki, tekrarda koçunun hedefi. Boş bıraktığın set kaydedilmez.</Body>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>Kaydedilemedi: {save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Notice tone="success">Antrenmanın kaydedildi.</Notice> : null}
      <Button label={existing ? 'Güncelle' : 'Kaydet'} onPress={submit} busy={save.isPending} />
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  superset: { backgroundColor: colors.surfaceHigh, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  supersetText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  last: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  copy: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, paddingVertical: 6, alignSelf: 'flex-start' },
  setHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  columnLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  column: { width: 92, textAlign: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  setLabel: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  kind: { fontSize: 12, fontWeight: '700' },
  drop: { color: colors.textSecondary, fontSize: 12, paddingLeft: space.xs },
})
