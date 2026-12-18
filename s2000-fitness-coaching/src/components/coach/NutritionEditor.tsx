import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { confirmDelete, Notice } from '@/components/LogParts'
import { Sheet } from '@/components/Sheet'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, ErrorText, Eyebrow, Field, Segmented, TextLink } from '@/components/ui'
import { numberOf, textOf } from '@/lib/numberText'
import { nutritionFields, useNutritionEditor } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'
import {
  DAY_TYPES,
  mealCalories,
  planTotals,
  splitBlocks,
  targetsOf,
  type Meal,
  type MealItem,
  type MealKind,
  type NutritionDayType,
  type NutritionPlan,
} from '@/types/nutrition'

/**
 * The nutrition plan editor (website: NutritionPlanEditor): the targets of training and rest days, then each kind of
 * day's meals and supplement blocks with their foods. The website also reorders by dragging; here new ones go last.
 */
export function NutritionEditor({ plan }: { plan: NutritionPlan }) {
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  const [editingMeal, setEditingMeal] = useState<{ meal?: Meal; kind: MealKind } | null>(null)
  const [editingItem, setEditingItem] = useState<{ mealId: string; item?: MealItem } | null>(null)
  const blocks = splitBlocks(plan, dayType)
  const totals = planTotals(plan, dayType)
  const targets = targetsOf(plan, dayType)
  return (
    <View style={{ gap: space.md }}>
      <TargetsCard key={plan.updatedAt} plan={plan} />
      <Segmented options={DAY_TYPES.map((entry) => ({ value: entry.value, label: entry.label }))} value={dayType} onChange={setDayType} />
      <Card style={{ gap: 4 }}>
        <Eyebrow muted>Listelenen besinlerin toplamı</Eyebrow>
        <Text style={styles.total}>
          {Math.round(totals.calories)} kcal
          {targets.calories !== null ? <Text style={styles.muted}>{` / hedef ${targets.calories}`}</Text> : null}
        </Text>
        <Text style={styles.muted}>
          P {Math.round(totals.proteinG)} g · K {Math.round(totals.carbsG)} g · Y {Math.round(totals.fatG)} g
        </Text>
      </Card>
      {blocks.meals.map((meal) => (
        <MealCard key={meal.id} meal={meal} onEdit={() => setEditingMeal({ meal, kind: meal.kind })} onAddItem={() => setEditingItem({ mealId: meal.id })} onEditItem={(item) => setEditingItem({ mealId: meal.id, item })} />
      ))}
      <Button label="+ Öğün ekle" variant="secondary" onPress={() => setEditingMeal({ kind: 'MEAL' })} />
      <Eyebrow muted>Takviyeler</Eyebrow>
      {blocks.supplements.map((meal) => (
        <MealCard key={meal.id} meal={meal} onEdit={() => setEditingMeal({ meal, kind: meal.kind })} onAddItem={() => setEditingItem({ mealId: meal.id })} onEditItem={(item) => setEditingItem({ mealId: meal.id, item })} />
      ))}
      <Button label="+ Takviye bloğu ekle" variant="secondary" onPress={() => setEditingMeal({ kind: 'SUPPLEMENT' })} />
      {editingMeal ? <MealSheet planId={plan.id} dayType={dayType} meal={editingMeal.meal} kind={editingMeal.kind} onClose={() => setEditingMeal(null)} /> : null}
      {editingItem ? <ItemSheet mealId={editingItem.mealId} item={editingItem.item} onClose={() => setEditingItem(null)} /> : null}
    </View>
  )
}

const TARGET_BOXES = [
  { key: 'targetCalories', rest: 'restTargetCalories', label: 'Kalori (kcal)' },
  { key: 'targetProteinG', rest: 'restTargetProteinG', label: 'Protein (g)' },
  { key: 'targetCarbsG', rest: 'restTargetCarbsG', label: 'Karbonhidrat (g)' },
  { key: 'targetFatG', rest: 'restTargetFatG', label: 'Yağ (g)' },
] as const

type TargetKey = (typeof TARGET_BOXES)[number]['key'] | (typeof TARGET_BOXES)[number]['rest']

function TargetsCard({ plan }: { plan: NutritionPlan }) {
  const edit = useNutritionEditor()
  const [values, setValues] = useState<Record<TargetKey, string>>(() => {
    const entries = TARGET_BOXES.flatMap((box) => [
      [box.key, textOf(plan[box.key])],
      [box.rest, textOf(plan[box.rest])],
    ])
    return Object.fromEntries(entries) as Record<TargetKey, string>
  })
  const [water, setWater] = useState(textOf(plan.waterLiters))
  const [note, setNote] = useState(plan.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const save = () => {
    const numbers: Partial<Record<TargetKey | 'waterLiters', number | null>> = {}
    for (const key of Object.keys(values) as TargetKey[]) numbers[key] = numberOf(values[key])
    numbers.waterLiters = numberOf(water)
    if (Object.values(numbers).some((value) => Number.isNaN(value))) {
      setError('Hedefleri 0 ya da daha büyük sayı olarak yaz.')
      return
    }
    setError(null)
    setSaved(false)
    edit.updatePlan.mutate(
      { planId: plan.id, input: { ...nutritionFields(plan), ...numbers, note: note.trim() || null } },
      { onSuccess: () => setSaved(true), onError: (failure) => setError(failure.message) },
    )
  }
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Günlük hedefler</Eyebrow>
      <View style={styles.targetsHead}>
        <View style={{ flex: 1.3 }} />
        <Text style={[styles.columnHead, { flex: 1 }]}>Antrenman</Text>
        <Text style={[styles.columnHead, { flex: 1 }]}>Dinlenme</Text>
      </View>
      {TARGET_BOXES.map((box) => (
        <View key={box.key} style={styles.targetsRow}>
          <Text style={[styles.label, { flex: 1.3 }]}>{box.label}</Text>
          {[box.key, box.rest].map((key) => (
            <View key={key} style={{ flex: 1 }}>
              <TextInput
                accessibilityLabel={`${box.label}, ${key === box.key ? 'antrenman' : 'dinlenme'} günü`}
                value={values[key]}
                onChangeText={(text) => setValues({ ...values, [key]: text })}
                keyboardType="decimal-pad"
                placeholder="—"
                placeholderTextColor={colors.textMuted}
                style={styles.box}
              />
            </View>
          ))}
        </View>
      ))}
      <Field label="Günlük su (litre)" value={water} onChangeText={setWater} keyboardType="decimal-pad" />
      <Field label="Plan notu" value={note} onChangeText={setNote} multiline maxLength={2000} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {saved && !edit.updatePlan.isPending ? <Notice tone="success">Kaydedildi</Notice> : null}
      <Button label="Hedefleri kaydet" busy={edit.updatePlan.isPending} onPress={save} />
    </Card>
  )
}

function MealCard({ meal, onEdit, onAddItem, onEditItem }: { meal: Meal; onEdit: () => void; onAddItem: () => void; onEditItem: (item: MealItem) => void }) {
  const items = [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder)
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.mealName}>{meal.name}</Text>
          <Text style={styles.muted}>
            {[meal.timeHint, meal.kind === 'MEAL' ? `${Math.round(mealCalories(meal))} kcal` : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <TextLink label="Düzenle" onPress={onEdit} />
      </View>
      {meal.note ? <Body muted>{meal.note}</Body> : null}
      {items.map((item) => (
        <Pressable key={item.id} onPress={() => onEditItem(item)} accessibilityRole="button" style={styles.item}>
          <Text style={[styles.itemName, { flex: 1 }]}>
            {item.name}
            {item.amount ? <Text style={styles.muted}>{` · ${item.amount}`}</Text> : <Text style={{ color: colors.warning }}> · miktar yok</Text>}
          </Text>
          {item.calories !== null ? <Text style={styles.muted}>{item.calories} kcal</Text> : null}
        </Pressable>
      ))}
      <TextLink label={meal.kind === 'SUPPLEMENT' ? '+ Takviye ekle' : '+ Besin ekle'} onPress={onAddItem} />
    </Card>
  )
}

function MealSheet({ planId, dayType, meal, kind, onClose }: { planId: string; dayType: NutritionDayType; meal?: Meal; kind: MealKind; onClose: () => void }) {
  const edit = useNutritionEditor()
  const [name, setName] = useState(meal?.name ?? '')
  const [timeHint, setTimeHint] = useState(meal?.timeHint ?? '')
  const [note, setNote] = useState(meal?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const noun = kind === 'SUPPLEMENT' ? 'Takviye bloğu' : 'Öğün'
  const done = { onSuccess: onClose, onError: (failure: Error) => setError(failure.message) }
  const save = () => {
    if (!name.trim()) {
      setError(`${noun} adını yaz.`)
      return
    }
    const input = { name: name.trim(), timeHint: timeHint.trim() || null, note: note.trim() || null, kind, dayType }
    if (meal) edit.updateMeal.mutate({ mealId: meal.id, input }, done)
    else edit.addMeal.mutate({ planId, input }, done)
  }
  return (
    <Sheet title={meal ? `${noun} düzenle` : `${noun} ekle`} onClose={onClose} busy={edit.addMeal.isPending || edit.updateMeal.isPending}>
      <Field label="Ad" value={name} onChangeText={setName} placeholder={kind === 'SUPPLEMENT' ? 'Örn. Sabah takviyeleri' : 'Örn. Kahvaltı'} maxLength={120} />
      <Field label="Saat / zaman" value={timeHint} onChangeText={setTimeHint} placeholder="Örn. 08:00 ya da antrenman sonrası" maxLength={60} />
      <Field label="Not" value={note} onChangeText={setNote} multiline maxLength={1000} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={meal ? 'Kaydet' : 'Ekle'} busy={edit.addMeal.isPending || edit.updateMeal.isPending} onPress={save} />
      {meal ? (
        <Button
          label={`${noun} sil`}
          variant="ghost"
          busy={edit.removeMeal.isPending}
          onPress={() => confirmDelete(`${noun} sil`, `"${meal.name}" ve içindeki ${meal.items.length} kalem silinsin mi?`, () => edit.removeMeal.mutate(meal.id, done))}
        />
      ) : null}
    </Sheet>
  )
}

const MACROS = [
  { key: 'calories', label: 'Kalori (kcal)' },
  { key: 'proteinG', label: 'Protein (g)' },
  { key: 'carbsG', label: 'Karbonhidrat (g)' },
  { key: 'fatG', label: 'Yağ (g)' },
] as const

type MacroKey = (typeof MACROS)[number]['key']

function ItemSheet({ mealId, item, onClose }: { mealId: string; item?: MealItem; onClose: () => void }) {
  const edit = useNutritionEditor()
  const [name, setName] = useState(item?.name ?? '')
  const [amount, setAmount] = useState(item?.amount ?? '')
  const [macros, setMacros] = useState<Record<MacroKey, string>>(() => ({
    calories: textOf(item?.calories),
    proteinG: textOf(item?.proteinG),
    carbsG: textOf(item?.carbsG),
    fatG: textOf(item?.fatG),
  }))
  const [note, setNote] = useState(item?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const done = { onSuccess: onClose, onError: (failure: Error) => setError(failure.message) }
  const save = () => {
    if (!name.trim()) {
      setError('Besinin adını yaz.')
      return
    }
    const numbers = Object.fromEntries(MACROS.map((macro) => [macro.key, numberOf(macros[macro.key])])) as Record<MacroKey, number | null>
    if (Object.values(numbers).some((value) => Number.isNaN(value))) {
      setError('Kalori ve makroları 0 ya da daha büyük sayı olarak yaz.')
      return
    }
    const input = { name: name.trim(), amount: amount.trim() || null, ...numbers, note: note.trim() || null }
    if (item) edit.updateItem.mutate({ itemId: item.id, input }, done)
    else edit.addItem.mutate({ mealId, input }, done)
  }
  return (
    <Sheet title={item ? 'Besini düzenle' : 'Besin ekle'} onClose={onClose} busy={edit.addItem.isPending || edit.updateItem.isPending}>
      <Field label="Ad" value={name} onChangeText={setName} placeholder="Örn. Yulaf ezmesi" maxLength={120} />
      <Field label="Miktar" value={amount} onChangeText={setAmount} placeholder="Örn. 80 g, 1 orta boy" maxLength={60} />
      <View style={styles.macros}>
        {MACROS.map((macro) => (
          <View key={macro.key} style={styles.macro}>
            <Field label={macro.label} value={macros[macro.key]} onChangeText={(text) => setMacros({ ...macros, [macro.key]: text })} keyboardType="decimal-pad" />
          </View>
        ))}
      </View>
      <Field label="Not" value={note} onChangeText={setNote} multiline maxLength={1000} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={item ? 'Kaydet' : 'Ekle'} busy={edit.addItem.isPending || edit.updateItem.isPending} onPress={save} />
      {item ? (
        <Button
          label="Besini sil"
          variant="ghost"
          busy={edit.removeItem.isPending}
          onPress={() => confirmDelete('Besini sil', `"${item.name}" silinsin mi?`, () => edit.removeItem.mutate(item.id, done))}
        />
      ) : null}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  total: { color: colors.textPrimary, fontSize: 20, fontWeight: '800', fontFamily: 'display' },
  muted: { color: colors.textMuted, fontSize: 12, fontWeight: '400' },
  label: { color: colors.textSecondary, fontSize: 13 },
  columnHead: { color: colors.textMuted, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  targetsHead: { flexDirection: 'row', gap: space.sm },
  targetsRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  box: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  mealName: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  itemName: { color: colors.textSecondary, fontSize: 14 },
  macros: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  macro: { width: '48%' },
})
