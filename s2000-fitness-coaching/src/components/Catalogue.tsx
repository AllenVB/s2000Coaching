import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text, TextInput } from '@/components/Text'
import { Chip, Empty, ErrorText, Loading } from '@/components/ui'
import { filterCatalogue, groupsIn, type CatalogueExercise } from '@/lib/catalogue'
import { useCatalogue } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import { muscleGroupLabel, type MuscleGroup } from '@/types/training'

/** At most this many rows at once; the search narrows the rest. */
const SHOWN = 60

/**
 * The coach's exercise catalogue with a search and muscle-group filters. A tap calls `onPick`: for a visitor that is
 * the "account needed" prompt, for a member it adds the exercise to the day being built.
 */
export function Catalogue({ onPick, pickLabel = '+' }: { onPick: (exercise: CatalogueExercise) => void; pickLabel?: string }) {
  const catalogue = useCatalogue()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const list = useMemo(() => catalogue.data ?? [], [catalogue.data])
  const shown = useMemo(() => filterCatalogue(list, search, group), [list, search, group])

  if (catalogue.isLoading) return <Loading />
  if (catalogue.isError) return <ErrorText>{catalogue.error.message}</ErrorText>

  return (
    <View style={{ gap: space.md }}>
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Hareket ara (ör. squat, göğüs)"
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        accessibilityLabel="Hareket ara"
        style={styles.search}
      />
      <View style={styles.chips}>
        <Chip label="Tümü" selected={group === null} onPress={() => setGroup(null)} />
        {groupsIn(list).map((value) => (
          <Chip key={value} label={muscleGroupLabel(value)} selected={group === value} onPress={() => setGroup(value)} />
        ))}
      </View>
      {shown.length === 0 ? <Empty title="Hareket bulunamadı">Aramayı ya da kas grubunu değiştir.</Empty> : null}
      <View style={styles.list}>
        {shown.slice(0, SHOWN).map((exercise, index) => (
          <Pressable
            key={exercise.id}
            accessibilityRole="button"
            accessibilityLabel={`${exercise.name} ekle`}
            onPress={() => onPick(exercise)}
            style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && { opacity: 0.7 }]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{exercise.name}</Text>
              {exercise.muscleGroup ? <Text style={styles.group}>{muscleGroupLabel(exercise.muscleGroup)}</Text> : null}
            </View>
            <Text style={styles.add}>{pickLabel}</Text>
          </Pressable>
        ))}
      </View>
      {shown.length > SHOWN ? <Text style={styles.group}>{shown.length - SHOWN} hareket daha; aramayla daralt.</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  search: {
    minHeight: 48,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.lg,
    fontSize: 15,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  list: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 56, paddingVertical: space.sm },
  divider: { borderTopColor: colors.border, borderTopWidth: 1 },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  group: { color: colors.textSecondary, fontSize: 12 },
  add: { color: colors.primary, fontSize: 22, fontWeight: '800', minWidth: 24, textAlign: 'center' },
})
