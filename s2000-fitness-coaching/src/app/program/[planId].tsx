import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { Catalogue } from '@/components/Catalogue'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Eyebrow, Field, Loading } from '@/components/ui'
import { setRepsOf, type CatalogueExercise } from '@/lib/catalogue'
import { repsText } from '@/lib/plan'
import { useOwnPlanChange, useOwnPlans } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { MAX_DAYS, MAX_SETS, type PlanDay } from '@/types/training'

/**
 * Building one of the member's own programmes: days, and on each day exercises from the catalogue with their sets and
 * reps. Every change is saved at once (the own-plan endpoints answer with the whole programme).
 */
export default function OwnProgram() {
  const { planId } = useLocalSearchParams<{ planId: string }>()
  const plans = useOwnPlans()
  const change = useOwnPlanChange()
  const plan = plans.data?.find((candidate) => candidate.id === planId)
  const [dayName, setDayName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const run = (path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown, done?: () => void) => {
    setError(null)
    change.mutate({ path, method, body }, { onSuccess: done, onError: (failure) => setError(failure.message) })
  }

  if (plans.isLoading) return <Loading />
  if (!plan) return <Empty title="Program bulunamadı" />

  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  const removePlan = () =>
    Alert.alert('Programı sil', `"${plan.name}" ve içindeki tüm günler silinir.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => run(`/api/member/own-training-plans/${plan.id}`, 'DELETE', undefined, () => router.back()) },
    ])

  return (
    <ScrollView style={{ backgroundColor: colors.canvas }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: plan.name }} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {days.length === 0 ? <Empty title="Henüz gün yok">Programına ilk gününü ekle.</Empty> : null}
      {days.map((day, index) => (
        <DayEditor key={day.id} day={day} number={index + 1} run={run} busy={change.isPending} />
      ))}
      {plan.days.length < MAX_DAYS ? (
        <Card style={{ gap: space.md }}>
          <Field label="Yeni gün" value={dayName} onChangeText={setDayName} placeholder="ör. Üst vücut" maxLength={120} />
          <Button
            label="Gün ekle"
            variant="secondary"
            busy={change.isPending}
            onPress={() => {
              if (!dayName.trim()) {
                setError('Güne bir ad ver.')
                return
              }
              run(`/api/member/own-training-plans/${plan.id}/days`, 'POST', { name: dayName.trim() }, () => setDayName(''))
            }}
          />
        </Card>
      ) : (
        <Body muted>Bir program en fazla {MAX_DAYS} gün olabilir.</Body>
      )}
      <Button label="Programı sil" variant="ghost" onPress={removePlan} />
    </ScrollView>
  )
}

function DayEditor({ day, number, run, busy }: { day: PlanDay; number: number; run: (path: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown, done?: () => void) => void; busy: boolean }) {
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<CatalogueExercise | null>(null)
  const [sets, setSets] = useState('3')
  const [reps, setReps] = useState('10')
  const exercises = [...day.exercises].sort((a, b) => a.displayOrder - b.displayOrder)

  const add = () => {
    if (!picked) return
    const count = Math.min(Math.max(Number(sets) || 3, 1), MAX_SETS)
    run(`/api/member/own-training-plan-days/${day.id}/exercises`, 'POST', { exerciseId: picked.id, setReps: setRepsOf(count, reps) }, () => {
      setPicked(null)
      setAdding(false)
    })
  }

  const removeDay = () =>
    Alert.alert('Günü sil', `"${day.name}" ve hareketleri silinir.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => run(`/api/member/own-training-plan-days/${day.id}`, 'DELETE') },
    ])

  return (
    <Card style={{ gap: space.md }}>
      <View style={styles.dayHead}>
        <Eyebrow>{`${number}. gün`}</Eyebrow>
        <Text style={styles.dayName}>{day.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${day.name} gününü sil`} onPress={removeDay} hitSlop={10}>
          <Text style={styles.remove}>Sil</Text>
        </Pressable>
      </View>
      {exercises.map((item) => (
        <View key={item.id} style={styles.exercise}>
          <View style={{ flex: 1 }}>
            <Text style={styles.exerciseName}>{item.exercise.name}</Text>
            <Text style={styles.muted}>
              {item.setCount} set · {repsText(item.setReps?.[0] || item.reps)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.exercise.name} hareketini çıkar`}
            onPress={() => run(`/api/member/own-training-plan-exercises/${item.id}`, 'DELETE')}
            hitSlop={10}
          >
            <Text style={styles.remove}>Çıkar</Text>
          </Pressable>
        </View>
      ))}
      {picked ? (
        <View style={styles.picked}>
          <Text style={styles.exerciseName}>{picked.name}</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Field label={`Set (1–${MAX_SETS})`} value={sets} onChangeText={setSets} keyboardType="number-pad" maxLength={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Tekrar" value={reps} onChangeText={setReps} placeholder="ör. 8-10" maxLength={20} />
            </View>
          </View>
          <Button label="Güne ekle" onPress={add} busy={busy} />
          <Button label="Başka hareket seç" variant="ghost" onPress={() => setPicked(null)} />
        </View>
      ) : adding ? (
        <>
          <Catalogue onPick={setPicked} />
          <Button label="Kapat" variant="ghost" onPress={() => setAdding(false)} />
        </>
      ) : (
        <Button label="Hareket ekle" variant="secondary" onPress={() => setAdding(true)} />
      )}
    </Card>
  )
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dayName: { flex: 1, color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs, borderTopColor: colors.border, borderTopWidth: 1 },
  exerciseName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 13 },
  remove: { color: colors.error, fontSize: 13, fontWeight: '700' },
  picked: { gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary },
})
