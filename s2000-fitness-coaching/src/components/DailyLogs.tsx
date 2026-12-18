import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { ChipRow, DateChips, Notice, confirmDelete, openLog } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, Empty, ErrorText, Field, Loading, Row, TextLink } from '@/components/ui'
import { amountText, dayText, todayIso } from '@/lib/dates'
import { useActivity, useDeleteActivity, useDeleteIntake, useIntake, useSaveActivity, useSaveIntake, useWorkoutLogs } from '@/lib/logQueries'
import { activityInput, intakeInput, macroCalories, type IntakeForm } from '@/lib/logs'
import { useNutritionPlan } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import type { Activity } from '@/types/activity'
import { DAY_TYPES, type Intake, type IntakeDayType } from '@/types/intake'
import { parseFigure } from '@/types/monthlyRecord'
import { targetsOf } from '@/types/nutrition'

/* ---------- food and water ---------- */

/** "Beslenmeyi gir": the day's calories, macros and water; saving the same day again corrects it (website: DailyIntakeLog). */
export function IntakeEntry({ initialDate }: { initialDate?: string }) {
  const intake = useIntake()
  const [date, setDate] = useState(initialDate ?? todayIso())
  if (intake.isLoading) return <Loading />
  if (intake.isError) return <ErrorText>{intake.error.message}</ErrorText>
  const existing = intake.data?.find((row) => row.consumedOn === date)
  return (
    <View style={{ gap: space.lg }}>
      <DateChips value={date} onChange={setDate} />
      <IntakeFormView key={date} date={date} existing={existing} />
    </View>
  )
}

function IntakeFormView({ date, existing }: { date: string; existing: Intake | undefined }) {
  const save = useSaveIntake()
  const plan = useNutritionPlan()
  const workouts = useWorkoutLogs()
  const [form, setForm] = useState<IntakeForm>({
    dayType: existing?.dayType ?? '',
    calories: existing ? String(existing.calories) : '',
    carbs: existing?.carbsG != null ? String(existing.carbsG) : '',
    fat: existing?.fatG != null ? String(existing.fatG) : '',
    protein: existing?.proteinG != null ? String(existing.proteinG) : '',
    water: existing?.waterLiters != null ? String(existing.waterLiters).replace('.', ',') : '',
  })
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<IntakeForm>) => setForm((current) => ({ ...current, ...patch }))
  // Suggested from the workout log, but the member decides: nothing is saved unless they pick one.
  const trainedThatDay = workouts.data?.some((log) => log.performedOn === date) ?? false

  const submit = () => {
    setError(null)
    const result = intakeInput(form, date)
    if ('error' in result) {
      setError(result.error)
      return
    }
    save.mutate(result.input)
  }

  return (
    <Card style={{ gap: space.md }}>
      <Body muted>O gün aldığın toplam kaloriyi, makroları ve içtiğin suyu yaz. Aynı güne tekrar kaydedersen o gün güncellenir.</Body>
      <ChipRow label="Gün türü *">
        {DAY_TYPES.map((type) => (
          <Chip key={type.value} label={type.label} selected={form.dayType === type.value} onPress={() => set({ dayType: type.value })} />
        ))}
      </ChipRow>
      {form.dayType === '' && trainedThatDay ? <Body muted>O gün antrenman kaydın var.</Body> : null}
      <Field label="Kalori (kcal) *" value={form.calories} onChangeText={(calories) => set({ calories })} keyboardType="number-pad" placeholder="örn. 2400" />
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <Field label="Karbonhidrat (g)" value={form.carbs} onChangeText={(carbs) => set({ carbs })} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Yağ (g)" value={form.fat} onChangeText={(fat) => set({ fat })} keyboardType="number-pad" />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <Field label="Protein (g)" value={form.protein} onChangeText={(protein) => set({ protein })} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Su (litre)" value={form.water} onChangeText={(water) => set({ water })} keyboardType="decimal-pad" placeholder="örn. 3,5" />
        </View>
      </View>
      {form.dayType !== '' ? <TargetLeft form={form} dayType={form.dayType} plan={plan.data ?? null} /> : null}
      {existing ? <Notice tone="warning">Bu tarih için kayıt var; kaydedersen güncellenir.</Notice> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Notice tone="success">Kaydedildi.</Notice> : null}
      <Button label={existing ? 'Güncelle' : 'Kaydet'} onPress={submit} busy={save.isPending} />
    </Card>
  )
}

/** The coach's target for that kind of day and what is left of it after what was typed. */
function TargetLeft({ form, dayType, plan }: { form: IntakeForm; dayType: IntakeDayType; plan: Parameters<typeof targetsOf>[0] | null }) {
  const label = DAY_TYPES.find((type) => type.value === dayType)?.label ?? ''
  const targets = plan ? targetsOf(plan, dayType === 'DINLENME' ? 'REST' : 'TRAINING') : null
  if (!targets || targets.calories === null) return <Body muted>{label} için koçunun belirlediği bir kalori hedefi yok.</Body>
  const fromMacros = macroCalories(form.carbs, form.fat, form.protein)
  const typed = parseFigure(form.calories)
  const eaten = fromMacros ?? (typeof typed === 'number' ? typed : null)
  const left = eaten === null ? null : targets.calories - eaten
  const macros: [string, number | null, string][] = [
    ['Karbonhidrat', targets.carbsG, form.carbs],
    ['Yağ', targets.fatG, form.fat],
    ['Protein', targets.proteinG, form.protein],
  ]
  const macroLeft = macros
    .filter(([, goal]) => goal !== null)
    .map(([name, goal, text]) => {
      const value = parseFigure(text)
      const rest = (goal as number) - (typeof value === 'number' ? value : 0)
      return `${name} ${rest >= 0 ? `${amountText(rest)} g` : `${amountText(-rest)} g fazla`}`
    })
  return (
    <View style={styles.target}>
      <Text style={styles.targetText}>
        {label} hedefi: <Text style={{ fontWeight: '800' }}>{amountText(targets.calories)} kcal</Text>
        {eaten !== null ? ` · ${fromMacros !== null ? 'makrolarına göre' : 'girdiğin'} ${amountText(eaten)} kcal` : ''}
      </Text>
      {left !== null ? (
        <Text style={[styles.targetText, { fontWeight: '800', color: left >= 0 ? colors.success : colors.warning }]}>
          {left >= 0 ? `Hedefe kalan: ${amountText(left)} kcal` : `Hedefi ${amountText(-left)} kcal aştın`}
        </Text>
      ) : (
        <Text style={[styles.targetText, { color: colors.textMuted }]}>Makrolarını ya da kalorini yazınca hedefe kalan burada görünür.</Text>
      )}
      {macroLeft.length > 0 ? <Text style={[styles.targetText, { color: colors.textSecondary }]}>Kalan makro: {macroLeft.join(' · ')}</Text> : null}
    </View>
  )
}

/** The days entered so far, newest first, each to correct or delete. */
export function IntakeHistory() {
  const intake = useIntake()
  const remove = useDeleteIntake()
  if (intake.isLoading) return <Loading />
  if (intake.isError) return <ErrorText>{intake.error.message}</ErrorText>
  const rows = [...(intake.data ?? [])].sort((a, b) => b.consumedOn.localeCompare(a.consumedOn))
  if (rows.length === 0) return <Empty title="Henüz beslenme kaydın yok" />
  return (
    <View style={{ gap: space.md }}>
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      {rows.map((row) => (
        <Card key={row.id} style={{ gap: space.sm }}>
          <EntryHead
            title={dayText(row.consumedOn)}
            hint={DAY_TYPES.find((type) => type.value === row.dayType)?.label.replace(' günü', '') ?? ''}
            onEdit={() => openLog('gir', 'beslenme', { tarih: row.consumedOn })}
            onDelete={() =>
              confirmDelete('Kaydı sil', `${dayText(row.consumedOn)} tarihli beslenme kaydını silmek istediğine emin misin?`, () => remove.mutate(row.id))
            }
          />
          <Row label="Kalori" value={`${amountText(row.calories)} kcal`} />
          <Row label="K / Y / P (g)" value={[row.carbsG, row.fatG, row.proteinG].map((value) => value ?? '—').join(' / ')} />
          <Row label="Su" value={row.waterLiters !== null ? `${amountText(row.waterLiters)} L` : '—'} />
        </Card>
      ))}
    </View>
  )
}

/* ---------- steps and cardio ---------- */

/** "Kardiyoyu gir": the day's steps and cardio minutes (website: ActivityLog). */
export function ActivityEntry({ initialDate }: { initialDate?: string }) {
  const activity = useActivity()
  const [date, setDate] = useState(initialDate ?? todayIso())
  if (activity.isLoading) return <Loading />
  if (activity.isError) return <ErrorText>{activity.error.message}</ErrorText>
  const existing = activity.data?.find((row) => row.performedOn === date)
  return (
    <View style={{ gap: space.lg }}>
      <DateChips value={date} onChange={setDate} />
      <ActivityFormView key={date} date={date} existing={existing} />
    </View>
  )
}

function ActivityFormView({ date, existing }: { date: string; existing: Activity | undefined }) {
  const save = useSaveActivity()
  const [steps, setSteps] = useState(existing?.steps != null ? String(existing.steps) : '')
  const [cardio, setCardio] = useState(existing?.cardioMinutes != null ? String(existing.cardioMinutes) : '')
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    setError(null)
    const result = activityInput(steps, cardio, date)
    if ('error' in result) {
      setError(result.error)
      return
    }
    save.mutate(result.input)
  }
  return (
    <Card style={{ gap: space.md }}>
      <Body muted>O gün attığın adım sayısını ve yaptığın kardiyonun süresini (dakika) yaz. Aynı güne tekrar kaydedersen güncellenir.</Body>
      <Field label="Adım sayısı" value={steps} onChangeText={setSteps} keyboardType="number-pad" placeholder="örn. 8000" />
      <Field label="Kardiyo (dakika)" value={cardio} onChangeText={setCardio} keyboardType="number-pad" placeholder="örn. 30" />
      {existing ? <Notice tone="warning">Bu tarih için kayıt var; kaydedersen güncellenir.</Notice> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {save.isError ? <ErrorText>{save.error.message}</ErrorText> : null}
      {save.isSuccess ? <Notice tone="success">Kaydedildi.</Notice> : null}
      <Button label={existing ? 'Güncelle' : 'Kaydet'} onPress={submit} busy={save.isPending} />
    </Card>
  )
}

export function ActivityHistory() {
  const activity = useActivity()
  const remove = useDeleteActivity()
  if (activity.isLoading) return <Loading />
  if (activity.isError) return <ErrorText>{activity.error.message}</ErrorText>
  const rows = [...(activity.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn))
  if (rows.length === 0) return <Empty title="Henüz adım ya da kardiyo kaydın yok" />
  return (
    <View style={{ gap: space.md }}>
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      {rows.map((row) => (
        <Card key={row.id} style={{ gap: space.sm }}>
          <EntryHead
            title={dayText(row.performedOn)}
            onEdit={() => openLog('gir', 'kardiyo', { tarih: row.performedOn })}
            onDelete={() =>
              confirmDelete('Kaydı sil', `${dayText(row.performedOn)} tarihli adım/kardiyo kaydını silmek istediğine emin misin?`, () => remove.mutate(row.id))
            }
          />
          <Row label="Adım" value={row.steps !== null ? amountText(row.steps) : '—'} />
          <Row label="Kardiyo" value={row.cardioMinutes !== null ? `${row.cardioMinutes} dk` : '—'} />
        </Card>
      ))}
    </View>
  )
}

function EntryHead({ title, hint, onEdit, onDelete }: { title: string; hint?: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <View style={styles.head}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <TextLink label="Düzenle" onPress={onEdit} />
      <TextLink label="Sil" onPress={onDelete} />
    </View>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  target: { gap: 4, borderWidth: 1, borderColor: 'rgba(255, 107, 44, 0.3)', backgroundColor: 'rgba(255, 107, 44, 0.06)', borderRadius: radius.md, padding: space.md },
  targetText: { color: colors.textPrimary, fontSize: 13, lineHeight: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  hint: { color: colors.textSecondary, fontSize: 13 },
})
