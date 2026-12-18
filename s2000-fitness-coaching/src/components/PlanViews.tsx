import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Card, Empty, Eyebrow, Pill, Segmented } from '@/components/ui'
import { dayText } from '@/lib/dates'
import { daySummary, exercisesOf } from '@/lib/plan'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { INTENSITY_LABELS, weeklyMinutes, type CardioPlan } from '@/types/cardio'
import { DAY_TYPES, splitBlocks, targetsOf, type Meal, type NutritionDayType, type NutritionPlan } from '@/types/nutrition'
import type { TrainingPlan } from '@/types/training'

/** How a plan reads: the member's Planlarım and the coach's view of a student's plans share these. */
/** A nutrition plan with its day-type switch, targets, meals and supplements. */
export function NutritionPlanView({ plan }: { plan: NutritionPlan }) {
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  const { meals, supplements } = splitBlocks(plan, dayType)
  const targets = targetsOf(plan, dayType)
  const figures = [
    targets.calories != null ? { value: targets.calories.toLocaleString('tr-TR'), label: 'kcal' } : null,
    targets.proteinG != null ? { value: `${targets.proteinG} g`, label: 'Protein' } : null,
    targets.carbsG != null ? { value: `${targets.carbsG} g`, label: 'Karb.' } : null,
    targets.fatG != null ? { value: `${targets.fatG} g`, label: 'Yağ' } : null,
  ].filter((figure): figure is { value: string; label: string } => figure !== null)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <Segmented options={DAY_TYPES.map((day) => ({ value: day.value, label: day.short }))} value={dayType} onChange={setDayType} />
      {figures.length > 0 || plan.waterLiters != null ? (
        <View style={styles.figures}>
          {figures.map((figure) => (
            <Figure key={figure.label} {...figure} />
          ))}
          {plan.waterLiters != null ? <Figure value={`${String(plan.waterLiters).replace('.', ',')} L`} label="Su" /> : null}
        </View>
      ) : null}
      {meals.map((meal, index) => (
        <MealCard key={meal.id} meal={meal} badge={String(index + 1).padStart(2, '0')} />
      ))}
      {meals.length === 0 ? <Empty title="Bu gün için öğün yok" /> : null}
      {supplements.length > 0 ? <Eyebrow muted>Supplementler</Eyebrow> : null}
      {supplements.map((meal, index) => (
        <MealCard key={meal.id} meal={meal} badge={`S${index + 1}`} />
      ))}
    </View>
  )
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.figure}>
      <View style={styles.figureBar} />
      <Text style={styles.figureValue}>{value}</Text>
      <Text style={styles.figureLabel}>{upper(label)}</Text>
    </View>
  )
}

function MealCard({ meal, badge }: { meal: Meal; badge: string }) {
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      <View style={styles.mealHead}>
        <View style={styles.smallBadge}>
          <Text style={styles.smallBadgeText}>{badge}</Text>
        </View>
        <Text style={[styles.dayName, { flex: 1 }]}>{meal.name}</Text>
        {meal.timeHint ? <Pill label={meal.timeHint} /> : null}
      </View>
      {items.map((item, index) => (
        <View key={item.id} style={[styles.itemRow, index > 0 && styles.itemDivider]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemName}>{item.name}</Text>
            {item.note ? <Text style={styles.muted}>{item.note}</Text> : null}
          </View>
          <Text style={[styles.itemAmount, !item.amount && { color: colors.textMuted }]}>{item.amount || '—'}</Text>
        </View>
      ))}
      {items.length === 0 ? <Text style={[styles.muted, { padding: space.lg }]}>Henüz besin eklenmedi.</Text> : null}
      {meal.note ? (
        <View style={styles.mealNote}>
          <Text style={styles.noteLabel}>Not</Text>
          <Text style={[styles.itemName, { flex: 1 }]}>{meal.note}</Text>
        </View>
      ) : null}
    </Card>
  )
}

/** A cardio plan: sessions a week, total minutes, each session. */
export function CardioPlanView({ plan }: { plan: CardioPlan }) {
  const minutes = weeklyMinutes(plan)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <View style={styles.figures}>
        <Figure value={String(plan.sessions.length)} label="Seans / hafta" />
        {minutes > 0 ? <Figure value={`${minutes} dk`} label="Toplam" /> : null}
      </View>
      {plan.sessions.map((session, index) => (
        <Card key={session.id ?? index} style={{ gap: space.sm }}>
          <View style={styles.sessionHead}>
            <View style={styles.dayTag}>
              <Text style={styles.dayTagText}>{session.dayLabel || 'Gün'}</Text>
            </View>
            <Text style={[styles.dayName, { flex: 1 }]}>{session.activity}</Text>
            {session.durationMinutes ? <Text style={styles.minutes}>{session.durationMinutes} dk</Text> : null}
          </View>
          {session.intensity ? <Pill label={INTENSITY_LABELS[session.intensity]} /> : null}
          {session.target ? (
            <Text style={styles.itemName}>
              <Text style={styles.noteLabel}>Hedef </Text>
              {session.target}
            </Text>
          ) : null}
          {session.note ? <Text style={styles.muted}>{session.note}</Text> : null}
        </Card>
      ))}
      {plan.sessions.length === 0 ? <Empty title="Henüz seans eklenmedi" /> : null}
    </View>
  )
}

/**
 * A training plan opened out, every day with its exercises and sets: for the coach, who reads a student's plan here
 * (the member opens one day at a time from Planlarım instead).
 */
export function TrainingPlanDays({ plan }: { plan: TrainingPlan }) {
  const days = [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      {days.map((day, index) => (
        <Card key={day.id} style={{ gap: space.sm }}>
          <View style={styles.sessionHead}>
            <View style={styles.dayTag}>
              <Text style={styles.dayTagText}>{index + 1}</Text>
            </View>
            <Text style={[styles.dayName, { flex: 1 }]}>{day.name}</Text>
          </View>
          <Text style={styles.muted}>{daySummary(day)}</Text>
          {day.note ? <Text style={styles.muted}>{day.note}</Text> : null}
          {exercisesOf(day).map((entry) => (
            <View key={entry.exercise.id} style={styles.exercise}>
              <Text style={styles.itemName}>
                <Text style={styles.noteLabel}>{entry.badge} </Text>
                {entry.exercise.exercise.name}
              </Text>
              <Text style={styles.muted}>
                {entry.sets.map((set) => `${set.reps} (${set.kind})`).join(' · ')}
                {entry.rest ? ` · dinlenme ${entry.rest}` : ''}
                {entry.target ? ` · hedef ${entry.target}` : ''}
              </Text>
              {entry.notes.map((note) => (
                <Text key={note.label + note.text} style={styles.muted}>
                  {note.label}: {note.text}
                </Text>
              ))}
            </View>
          ))}
          {day.lastPerformedOn ? <Text style={styles.muted}>Son yapılış: {dayText(day.lastPerformedOn)}</Text> : null}
        </Card>
      ))}
      {days.length === 0 ? <Empty title="Henüz gün eklenmedi" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  planName: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  dayName: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  figure: {
    flexGrow: 1,
    minWidth: 72,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: 2,
  },
  figureBar: { width: 18, height: 3, borderRadius: 2, backgroundColor: colors.primary, marginBottom: 4 },
  figureValue: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  figureLabel: { color: colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  mealHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: colors.surfaceElevated,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  smallBadge: { minWidth: 32, height: 26, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  smallBadgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  itemDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  itemName: { color: colors.textPrimary, fontSize: 15, lineHeight: 20 },
  itemAmount: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', maxWidth: '45%', textAlign: 'right' },
  mealNote: { flexDirection: 'row', gap: space.sm, margin: space.md, marginTop: 0, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceElevated },
  noteLabel: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  exercise: { gap: 2, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  sessionHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayTag: { backgroundColor: colors.surfaceHigh, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  dayTagText: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  minutes: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
})
