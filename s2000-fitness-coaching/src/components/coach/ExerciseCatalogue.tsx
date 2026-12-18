import { useMemo, useState } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'

import { ChipRow, confirmDelete, Notice } from '@/components/LogParts'
import { choosePhoto } from '@/components/PhotoPicker'
import { Sheet } from '@/components/Sheet'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Chip, Empty, ErrorText, Field, Loading } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { useExerciseActions, useExercises } from '@/lib/planQueries'
import { fold } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { MUSCLE_GROUPS, muscleGroupLabel, type Exercise, type MuscleGroup } from '@/types/training'

/**
 * "Hareketler" (website: ExerciseCatalogPage): the exercise catalogue the plans draw on, by muscle group, each with its
 * video link, note and demonstration picture. The muscle split ("Kasları düzenle") is set on the website; a change
 * here keeps it.
 */
export function ExerciseCatalogue() {
  const exercises = useExercises()
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<MuscleGroup | 'ALL'>('ALL')
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const shown = useMemo(() => {
    const needle = fold(search.trim())
    return (exercises.data ?? [])
      .filter((exercise) => (group === 'ALL' || exercise.muscleGroup === group) && (needle === '' || fold(exercise.name).includes(needle)))
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
  }, [exercises.data, search, group])
  return (
    <View style={{ gap: space.md }}>
      <Body muted>Planlara eklediğin hareketler burada toplanır. Videosu ve görseli olan hareket, öğrencide antrenmanın başında görünür.</Body>
      <Button label="+ Yeni hareket" onPress={() => setEditing('new')} />
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Hareket ara"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Hareket ara"
        style={styles.search}
      />
      <ChipRow label="Kas grubu">
        <Chip label="Tümü" selected={group === 'ALL'} onPress={() => setGroup('ALL')} />
        {MUSCLE_GROUPS.map((entry) => (
          <Chip key={entry.value} label={entry.label} selected={group === entry.value} onPress={() => setGroup(entry.value)} />
        ))}
      </ChipRow>
      {exercises.isLoading ? <Loading /> : null}
      {exercises.isError ? <ErrorText>{exercises.error.message}</ErrorText> : null}
      {exercises.data ? <Text style={styles.muted}>{`${shown.length} hareket`}</Text> : null}
      {exercises.data && shown.length === 0 ? <Empty title="Hareket bulunamadı" /> : null}
      {shown.map((exercise) => (
        <Pressable key={exercise.id} onPress={() => setEditing(exercise)} accessibilityRole="button" style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{exercise.name}</Text>
            <Text style={styles.muted}>
              {[muscleGroupLabel(exercise.muscleGroup) || 'Grup yok', exercise.videoUrl ? 'video' : null, exercise.hasImage ? 'görsel' : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Text style={styles.muted}>›</Text>
        </Pressable>
      ))}
      {editing ? <ExerciseSheet exercise={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
    </View>
  )
}

function ExerciseSheet({ exercise, onClose }: { exercise?: Exercise; onClose: () => void }) {
  const actions = useExerciseActions()
  const { session } = useAuth()
  const [name, setName] = useState(exercise?.name ?? '')
  const [group, setGroup] = useState<MuscleGroup | null>(exercise ? exercise.muscleGroup : 'GOGUS')
  const [videoUrl, setVideoUrl] = useState(exercise?.videoUrl ?? '')
  const [note, setNote] = useState(exercise?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [imageFailed, setImageFailed] = useState(false)
  const pending = actions.create.isPending || actions.update.isPending
  const save = () => {
    if (!name.trim()) {
      setError('Hareketin adını yaz.')
      return
    }
    setError(null)
    const input = { name: name.trim(), muscleGroup: group, videoUrl: videoUrl.trim() || null, note: note.trim() || null }
    const done = { onSuccess: onClose, onError: (failure: Error) => setError(failure.message) }
    if (exercise) actions.update.mutate({ id: exercise.id, input }, done)
    else actions.create.mutate(input, done)
  }
  const current = exercise ? (actions.setImage.data ?? actions.removeImage.data ?? exercise) : undefined
  const imageUri =
    current?.hasImage && session?.token && !imageFailed
      ? `${API_BASE_URL}/api/admin/exercises/${current.id}/image?v=${encodeURIComponent(current.imageUpdatedAt ?? '')}`
      : null
  return (
    <Sheet title={exercise ? 'Hareketi düzenle' : 'Yeni hareket'} onClose={onClose} busy={pending}>
      <Field label="Hareket adı" value={name} onChangeText={setName} placeholder="Örn. Incline Dumbbell Press" maxLength={120} />
      <ChipRow label="Kas grubu">
        {MUSCLE_GROUPS.map((entry) => (
          <Chip key={entry.value} label={entry.label} selected={group === entry.value} onPress={() => setGroup(entry.value)} />
        ))}
      </ChipRow>
      <Field label="Video bağlantısı" value={videoUrl} onChangeText={setVideoUrl} placeholder="YouTube adresi" autoCapitalize="none" keyboardType="url" />
      <Field label="Not" value={note} onChangeText={setNote} multiline maxLength={1000} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label={exercise ? 'Kaydet' : 'Ekle'} busy={pending} onPress={save} />
      {exercise && current ? (
        <Card style={{ gap: space.sm }}>
          <Text style={styles.name}>Görsel</Text>
          {imageUri ? (
            <Image
              source={{ uri: imageUri, headers: { Authorization: `Bearer ${session?.token ?? ''}` } }}
              onError={() => setImageFailed(true)}
              resizeMode="contain"
              accessibilityLabel={`${exercise.name} hareketinin görseli`}
              style={styles.image}
            />
          ) : (
            <Body muted>Görsel yok. Öğrenci hareketin başında görsün diye bir fotoğraf ekleyebilirsin.</Body>
          )}
          {notice ? <Notice tone="success">{notice}</Notice> : null}
          {actions.setImage.isError ? <ErrorText>{actions.setImage.error.message}</ErrorText> : null}
          <Button
            label={current.hasImage ? 'Görseli değiştir' : 'Görsel ekle'}
            variant="secondary"
            busy={actions.setImage.isPending}
            onPress={() =>
              choosePhoto(
                (image) => {
                  setImageFailed(false)
                  actions.setImage.mutate({ id: exercise.id, image }, { onSuccess: () => setNotice('Görsel kaydedildi.') })
                },
                (problem) => setError(problem),
              )
            }
          />
          {current.hasImage ? (
            <Button
              label="Görseli kaldır"
              variant="ghost"
              busy={actions.removeImage.isPending}
              onPress={() =>
                confirmDelete('Görseli kaldır', 'Hareketin görseli kaldırılsın mı?', () =>
                  actions.removeImage.mutate(exercise.id, { onSuccess: () => setNotice('Görsel kaldırıldı.') }),
                )
              }
            />
          ) : null}
        </Card>
      ) : null}
      {exercise ? (
        <Button
          label="Hareketi sil"
          variant="ghost"
          busy={actions.remove.isPending}
          onPress={() =>
            confirmDelete('Hareketi sil', `"${exercise.name}" katalogdan silinsin mi? Planlarda kullanılıyorsa silinemez.`, () =>
              actions.remove.mutate(exercise.id, { onSuccess: onClose, onError: (failure) => setError(failure.message) }),
            )
          }
        />
      ) : null}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  search: {
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  muted: { color: colors.textMuted, fontSize: 12 },
  image: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.canvas },
})
