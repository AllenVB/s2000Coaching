import { Stack, useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'

import { askForAccount } from '@/components/accountGate'
import { ExerciseMedia, ExerciseProgressBars, RestTimer } from '@/components/ExerciseExtras'
import { openLog } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Loading } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { DEMO_PLAN, isDemoDay } from '@/lib/demo'
import { exercisesOf } from '@/lib/plan'
import { useOwnPlans, useTrainingPlan } from '@/lib/queries'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import type { PlanDay } from '@/types/training'

/** One training day to read in the gym: each exercise as a card, one line per set, then its notes. */
export default function TrainingDay() {
  const { dayId } = useLocalSearchParams<{ dayId: string }>()
  return isDemoDay(dayId) ? <DemoDay dayId={dayId} /> : <MemberDay dayId={dayId} />
}

/** A day of the sample programme the home page shows; read from the phone, so it opens without an account. */
function DemoDay({ dayId }: { dayId: string }) {
  return (
    <DayView
      day={DEMO_PLAN.days.find((candidate) => candidate.id === dayId)}
      loading={false}
      error={null}
      token={null}
      onLog={() => askForAccount('Antrenmanını kaydetmek')}
    />
  )
}

/** A day of the member's plan: the coach's plan, or one of the member's own programmes. */
function MemberDay({ dayId }: { dayId: string | undefined }) {
  const session = useMemberSession()
  const training = useTrainingPlan()
  const own = useOwnPlans()
  const day =
    training.data?.days.find((candidate) => candidate.id === dayId) ??
    own.data?.flatMap((plan) => plan.days).find((candidate) => candidate.id === dayId)
  return (
    <DayView
      day={day}
      loading={training.isLoading || own.isLoading}
      error={training.error?.message ?? null}
      token={session?.token ?? null}
      onLog={day ? () => openLog('gir', 'antrenman', { gun: day.id }) : undefined}
    />
  )
}

function DayView({
  day,
  loading,
  error,
  token,
  onLog,
}: {
  day: PlanDay | undefined
  loading: boolean
  error: string | null
  /** The member's token for the coach's exercise images; none for the sample programme. */
  token: string | null
  onLog?: () => void
}) {
  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: day?.name ?? 'Antrenman' }} />
      {loading ? <Loading /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {!loading && !day ? <Empty title="Bu gün programında bulunamadı" /> : null}
      {day?.note ? <Body muted>{day.note}</Body> : null}
      {day && onLog ? <Button label="Bu günü gir" onPress={onLog} /> : null}
      {day
        ? exercisesOf(day).map((item) => (
            <Card key={item.exercise.id} style={[styles.card, item.inSuperset && styles.superset]}>
              <View style={styles.head}>
                <View style={[styles.badge, item.inSuperset && { backgroundColor: colors.primary }]}>
                  <Text style={[styles.badgeText, item.inSuperset && { color: colors.canvas }]}>{item.badge}</Text>
                </View>
                <Text style={styles.name}>{item.exercise.exercise.name}</Text>
                {item.exercise.restSeconds ? <RestTimer seconds={item.exercise.restSeconds} /> : null}
              </View>
              {token ? <ExerciseMedia exercise={item.exercise.exercise} token={token} /> : null}
              {item.target ? (
                <Text style={styles.target}>
                  {upper('Hedef')} <Text style={styles.setWeight}>{item.target}</Text>
                </Text>
              ) : null}
              <View style={styles.sets}>
                {item.sets.map((set) => (
                  <View key={set.label} style={styles.setRow}>
                    <Text style={styles.setLabel}>{upper(set.label)}</Text>
                    <Text style={styles.setReps}>{set.reps}</Text>
                    <Text style={styles.setKind}>{set.kind}</Text>
                    {set.drop ? <Text style={styles.drop}>↳ {set.drop}</Text> : null}
                  </View>
                ))}
              </View>
              <ExerciseProgressBars history={item.exercise.weightHistory} />
              {item.notes.map((note) => (
                <View key={note.label + note.text} style={styles.note}>
                  <Text style={styles.noteLabel}>{note.label}</Text>
                  <Text style={styles.noteText}>{note.text}</Text>
                </View>
              ))}
            </Card>
          ))
        : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  card: { gap: space.md },
  superset: { borderLeftColor: colors.primary, borderLeftWidth: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: { minWidth: 34, height: 28, borderRadius: 8, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.textPrimary, fontSize: 12, fontWeight: '900' },
  name: { flex: 1, color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  sets: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  setRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.md,
    rowGap: 2,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    backgroundColor: colors.surfaceElevated,
  },
  setLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 1, width: 52 },
  setReps: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  setWeight: { color: colors.primary, fontSize: 14, fontWeight: '800' },
  target: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  setKind: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginLeft: 'auto' },
  drop: { color: colors.textSecondary, fontSize: 13, width: '100%', paddingLeft: 64 },
  note: { flexDirection: 'row', gap: space.sm, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md },
  noteLabel: { color: colors.primary, fontSize: 13, fontWeight: '800', minWidth: 64 },
  noteText: { flex: 1, color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
})
