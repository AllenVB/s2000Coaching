import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { ChipRow, confirmDelete } from '@/components/LogParts'
import { Sheet } from '@/components/Sheet'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Checkbox, Chip, ErrorText, Field, TextLink } from '@/components/ui'
import { addSet, changeSet, draftOf, inputOf, removeSet, setTypeAt, type ExerciseDraft } from '@/lib/exerciseDraft'
import { exercisesOf, daySummary } from '@/lib/plan'
import { useExercises, useTrainingEditor } from '@/lib/planQueries'
import { fold } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { clusterText, DROP_PERCENTS, MAX_DAYS, MAX_DROPS, MAX_SETS, SET_TYPES, type PlanDay, type PlanExercise, type TrainingPlan } from '@/types/training'

/**
 * The training plan editor (website: PlanEditor): its days, each day's exercises in order with their sets. The website
 * drags exercises between days and splits muscles; here they move up and down within a day.
 */
export function TrainingEditor({ plan }: { plan: TrainingPlan }) {
  const edit = useTrainingEditor()
  const days = useMemo(() => [...plan.days].sort((a, b) => a.dayOrder - b.dayOrder), [plan.days])
  const [editing, setEditing] = useState<{ dayId: string; exercise?: PlanExercise } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fail = (failure: Error) => setError(failure.message)

  const move = (day: PlanDay, index: number, by: -1 | 1) => {
    const ids = exercisesOf(day).map((row) => row.exercise.id)
    const target = index + by
    if (target < 0 || target >= ids.length) return
    ;[ids[index], ids[target]] = [ids[target], ids[index]]
    const layout = days.map((entry) => ({ dayId: entry.id, exerciseIds: entry.id === day.id ? ids : exercisesOf(entry).map((row) => row.exercise.id) }))
    edit.moveExercises.mutate({ planId: plan.id, days: layout }, { onError: fail })
  }

  return (
    <View style={{ gap: space.md }}>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {days.map((day) => (
        <DayCard
          key={day.id}
          day={day}
          onRename={(name, note) => edit.renameDay.mutate({ dayId: day.id, name, note }, { onError: fail })}
          onRemove={() =>
            confirmDelete('Günü sil', `"${day.name}" ve içindeki ${day.exercises.length} hareket silinsin mi? Bu geri alınamaz.`, () =>
              edit.removeDay.mutate(day.id, { onError: fail }),
            )
          }
          onAdd={() => setEditing({ dayId: day.id })}
          onEdit={(exercise) => setEditing({ dayId: day.id, exercise })}
          onMove={(index, by) => move(day, index, by)}
        />
      ))}
      {days.length < MAX_DAYS ? (
        <Button
          label="+ Gün ekle"
          variant="secondary"
          busy={edit.addDay.isPending}
          onPress={() => edit.addDay.mutate({ planId: plan.id, name: `Gün ${days.length + 1}` }, { onError: fail })}
        />
      ) : (
        <Body muted>{`Bir programda en çok ${MAX_DAYS} gün olur.`}</Body>
      )}
      {editing ? <ExerciseSheet dayId={editing.dayId} planExercise={editing.exercise} onClose={() => setEditing(null)} /> : null}
    </View>
  )
}

function DayCard({
  day,
  onRename,
  onRemove,
  onAdd,
  onEdit,
  onMove,
}: {
  day: PlanDay
  onRename: (name: string, note: string | null) => void
  onRemove: () => void
  onAdd: () => void
  onEdit: (exercise: PlanExercise) => void
  onMove: (index: number, by: -1 | 1) => void
}) {
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(day.name)
  const [note, setNote] = useState(day.note ?? '')
  const rows = exercisesOf(day)
  return (
    <Card style={{ gap: space.md }}>
      {renaming ? (
        <View style={{ gap: space.sm }}>
          <Field label="Gün adı" value={name} onChangeText={setName} maxLength={80} />
          <Field label="Gün notu" value={note} onChangeText={setNote} multiline maxLength={1000} />
          <View style={styles.row}>
            <Button
              label="Kaydet"
              disabled={name.trim() === ''}
              onPress={() => {
                onRename(name.trim(), note.trim() || null)
                setRenaming(false)
              }}
            />
            <Button label="Vazgeç" variant="ghost" onPress={() => setRenaming(false)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 2 }}>
          <Text style={styles.dayName}>{day.name}</Text>
          <Text style={styles.muted}>{daySummary(day)}</Text>
          {day.note ? <Text style={styles.note}>{day.note}</Text> : null}
        </View>
      )}
      {rows.map((row, index) => (
        <View key={row.exercise.id} style={styles.exercise}>
          <Text style={[styles.badge, row.inSuperset && { color: colors.primary }]}>{row.badge}</Text>
          <Pressable style={{ flex: 1, gap: 2 }} onPress={() => onEdit(row.exercise)} accessibilityRole="button" accessibilityLabel={`${row.exercise.exercise.name} düzenle`}>
            <Text style={styles.exerciseName}>{row.exercise.exercise.name}</Text>
            <Text style={styles.muted}>
              {row.sets.map((set) => set.reps.replace(' tekrar', '')).join(' · ')}
              {row.target ? ` · ${row.target}` : ''}
              {row.rest ? ` · ${row.rest}` : ''}
            </Text>
          </Pressable>
          <View style={styles.moves}>
            <MoveButton label="↑" disabled={index === 0} onPress={() => onMove(index, -1)} />
            <MoveButton label="↓" disabled={index === rows.length - 1} onPress={() => onMove(index, 1)} />
          </View>
        </View>
      ))}
      <Button label="+ Hareket ekle" variant="secondary" onPress={onAdd} />
      <View style={styles.links}>
        {!renaming ? (
          <TextLink
            label="Günü düzenle"
            onPress={() => {
              setName(day.name)
              setNote(day.note ?? '')
              setRenaming(true)
            }}
          />
        ) : null}
        <TextLink label="Günü sil" onPress={onRemove} />
      </View>
    </Card>
  )
}

function MoveButton({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label === '↑' ? 'Yukarı taşı' : 'Aşağı taşı'}
      style={[styles.move, disabled && { opacity: 0.3 }]}
      hitSlop={4}
    >
      <Text style={styles.moveText}>{label}</Text>
    </Pressable>
  )
}

/** Add or change one exercise (website: ExerciseForm). */
function ExerciseSheet({ dayId, planExercise, onClose }: { dayId: string; planExercise?: PlanExercise; onClose: () => void }) {
  const edit = useTrainingEditor()
  const catalogue = useExercises()
  const [draft, setDraft] = useState<ExerciseDraft>(() => draftOf(planExercise))
  const [typeOf, setTypeOf] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const pending = edit.addExercise.isPending || edit.updateExercise.isPending || edit.removeExercise.isPending
  const tooLong = planExercise !== undefined && draft.sets.length > MAX_SETS

  const suggestions = useMemo(() => {
    const needle = fold(draft.name.trim())
    if (needle.length < 2) return []
    return (catalogue.data ?? []).filter((exercise) => fold(exercise.name).includes(needle) && exercise.name !== draft.name.trim()).slice(0, 6)
  }, [catalogue.data, draft.name])

  const save = () => {
    const result = inputOf(draft, planExercise)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    const done = { onSuccess: onClose, onError: (failure: Error) => setError(failure.message) }
    if (planExercise) edit.updateExercise.mutate({ planExerciseId: planExercise.id, input: result.input }, done)
    else edit.addExercise.mutate({ dayId, input: result.input }, done)
  }

  return (
    <Sheet title={planExercise ? 'Hareketi düzenle' : 'Hareket ekle'} onClose={onClose} busy={pending}>
      <Field label="Egzersiz adı" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} placeholder="Örn. Bench Press" maxLength={120} />
      {suggestions.length > 0 ? (
        <ChipRow label="Katalogdan">
          {suggestions.map((exercise) => (
            <Chip key={exercise.id} label={exercise.name} selected={false} onPress={() => setDraft({ ...draft, name: exercise.name })} />
          ))}
        </ChipRow>
      ) : null}

      <Text style={styles.label}>Setler</Text>
      {draft.sets.map((set, index) => (
        <View key={index} style={{ gap: space.sm }}>
          <View style={styles.setRow}>
            <Text style={styles.setLabel}>{index + 1}.set</Text>
            <TextInput
              value={set.reps}
              onChangeText={(reps) => setDraft(changeSet(draft, index, { reps }))}
              placeholder="8-10"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={`${index + 1}. set tekrar`}
              style={[styles.input, { flex: 1 }]}
              maxLength={30}
            />
            <Pressable onPress={() => setTypeOf(typeOf === index ? null : index)} accessibilityRole="button" style={styles.type}>
              <Text style={styles.typeText}>{SET_TYPES.find((entry) => entry.value === set.type)?.short || 'çalışma'}</Text>
            </Pressable>
            {draft.sets.length > 1 ? (
              <Pressable onPress={() => setDraft(removeSet(draft, index))} accessibilityRole="button" accessibilityLabel={`${index + 1}. seti sil`} hitSlop={6}>
                <Text style={styles.remove}>×</Text>
              </Pressable>
            ) : null}
          </View>
          {typeOf === index ? (
            <ChipRow label={`${index + 1}. set türü`}>
              {SET_TYPES.map((entry) => (
                <Chip
                  key={entry.value}
                  label={entry.label}
                  selected={entry.value === set.type}
                  onPress={() => {
                    setDraft(setTypeAt(draft, index, entry.value))
                    setTypeOf(null)
                  }}
                />
              ))}
            </ChipRow>
          ) : null}
          {set.type === 'DROP' && set.drop ? (
            <View style={styles.drop}>
              <View style={styles.setRow}>
                <Text style={styles.muted}>Düşüş</Text>
                <TextInput
                  value={String(set.drop.count)}
                  onChangeText={(text) => {
                    const count = Math.min(MAX_DROPS, Math.max(1, Number(text.replace(/\D/g, '')) || 1))
                    setDraft(changeSet(draft, index, { drop: { ...set.drop!, count } }))
                  }}
                  keyboardType="number-pad"
                  accessibilityLabel="Düşüş sayısı"
                  style={[styles.input, { width: 52 }]}
                />
                <Text style={styles.muted}>× tekrar</Text>
                <TextInput
                  value={set.drop.reps}
                  onChangeText={(reps) => setDraft(changeSet(draft, index, { drop: { ...set.drop!, reps } }))}
                  placeholder="8"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Düşüş tekrarı"
                  style={[styles.input, { flex: 1 }]}
                />
              </View>
              <ChipRow label="Her düşüşte hafiflet">
                {DROP_PERCENTS.map((percent) => (
                  <Chip key={percent} label={`%${percent}`} selected={set.drop!.percent === percent} onPress={() => setDraft(changeSet(draft, index, { drop: { ...set.drop!, percent } }))} />
                ))}
              </ChipRow>
            </View>
          ) : null}
        </View>
      ))}
      {draft.sets.length < MAX_SETS ? <TextLink label="+ Set ekle" onPress={() => setDraft(addSet(draft))} /> : null}
      {draft.clusters.length > 0 ? (
        <Body muted>{`${draft.clusters.map(clusterText).join('; ')}. Kümeler web sitesinden değiştirilir.`}</Body>
      ) : null}

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Hedef kg" value={draft.weight} onChangeText={(weight) => setDraft({ ...draft, weight })} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Dinlenme (sn)" value={draft.rest} onChangeText={(rest) => setDraft({ ...draft, rest })} keyboardType="number-pad" />
        </View>
      </View>
      <Checkbox checked={draft.superset} onChange={(superset) => setDraft({ ...draft, superset })}>
        Sonraki hareketle süper set (aralarında dinlenme yok)
      </Checkbox>
      <Field label="Not" value={draft.note} onChangeText={(note) => setDraft({ ...draft, note })} multiline maxLength={1000} />
      {tooLong ? <ErrorText>{`Bu hareketin ${MAX_SETS}'dan fazla seti var; burada değiştirilemez, yalnızca silinebilir.`}</ErrorText> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={planExercise ? 'Kaydet' : 'Ekle'} busy={edit.addExercise.isPending || edit.updateExercise.isPending} disabled={tooLong} onPress={save} />
      {planExercise ? (
        <Button
          label="Hareketi sil"
          variant="ghost"
          busy={edit.removeExercise.isPending}
          onPress={() =>
            confirmDelete('Hareketi sil', `"${planExercise.exercise.name}" bu günden silinsin mi?`, () =>
              edit.removeExercise.mutate(planExercise.id, { onSuccess: onClose, onError: (failure) => setError(failure.message) }),
            )
          }
        />
      ) : null}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg },
  dayName: { color: colors.textPrimary, fontFamily: 'display', fontSize: 17, fontWeight: '700', textTransform: 'uppercase' },
  muted: { color: colors.textMuted, fontSize: 12 },
  note: { color: colors.textSecondary, fontSize: 13 },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.border },
  badge: { width: 26, color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  exerciseName: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  moves: { flexDirection: 'row', gap: 4 },
  move: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  moveText: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '500' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  setLabel: { width: 44, color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  type: { minHeight: 44, minWidth: 84, paddingHorizontal: space.sm, borderRadius: 8, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  typeText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  remove: { color: colors.textMuted, fontSize: 22, paddingHorizontal: 4 },
  drop: { gap: space.sm, marginLeft: 52, paddingLeft: space.sm, borderLeftWidth: 2, borderLeftColor: colors.primary },
})
