import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { ChipRow, confirmDelete, DateChips, Notice } from '@/components/LogParts'
import { PhotoField } from '@/components/PhotoPicker'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, ErrorText, Eyebrow, Field, Loading, TextLink } from '@/components/ui'
import { useApi, useAuth } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { dayText, todayIso } from '@/lib/dates'
import { imagePart, type PickedImage } from '@/lib/images'
import { colors, radius, space } from '@/lib/theme'
import { MEAL_SLOTS, slotLabel, type MealPhoto, type MealSlot } from '@/types/mealPhoto'

/**
 * Meal photos (website: mealPhotoApi): the member photographs a meal, the coach sees it next to the food log. Health
 * data, so only behind the consent (the caller wraps the member's side in HealthGate; the server checks it too).
 * `memberId` set: the coach's view of that student; otherwise the signed-in member's own.
 */
function useMealPhotos(memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  const key = memberId ? ['coach', 'member', memberId, 'meal-photos'] : ['member', 'meal-photos']
  const base = memberId ? `/api/admin/members/${memberId}/meal-photos` : '/api/member/meal-photos'
  const contentBase = memberId ? '/api/admin/meal-photos' : '/api/member/meal-photos'
  const queryClient = useQueryClient()
  const list = useQuery({
    queryKey: key,
    queryFn: async () => (await request<MealPhoto[]>(base)) ?? [],
    enabled: session?.role === (memberId ? 'coach' : 'member'),
  })
  const upload = useMutation({
    mutationFn: ({ image, eatenOn, slot, note }: { image: PickedImage; eatenOn: string; slot: MealSlot; note: string }) => {
      const body = new FormData()
      body.append('file', imagePart(image, 'ogun') as unknown as Blob)
      body.append('eatenOn', eatenOn)
      body.append('slot', slot)
      if (note.trim()) body.append('note', note.trim())
      return request<MealPhoto>('/api/member/meal-photos', { method: 'POST', body })
    },
    onSuccess: (created) => queryClient.setQueryData<MealPhoto[]>(key, (old) => [created, ...(old ?? [])]),
  })
  const remove = useMutation({
    mutationFn: (id: string) => request<void>(`${contentBase}/${id}`, { method: 'DELETE' }),
    onSuccess: (_nothing, id) => queryClient.setQueryData<MealPhoto[]>(key, (old) => old?.filter((photo) => photo.id !== id)),
  })
  return { list, upload, remove, thumbOf: (id: string) => `${API_BASE_URL}${contentBase}/${id}/content?thumb=true`, token: session?.token ?? '' }
}

/** The member's form: day, meal, photo and an optional note. */
export function MealPhotoUpload() {
  const { upload } = useMealPhotos()
  const [eatenOn, setEatenOn] = useState(todayIso)
  const [slot, setSlot] = useState<MealSlot | null>(null)
  const [image, setImage] = useState<PickedImage | null>(null)
  const [note, setNote] = useState('')
  const [done, setDone] = useState(false)

  const submit = () => {
    if (!slot || !image) return
    setDone(false)
    upload.mutate(
      { image, eatenOn, slot, note },
      {
        onSuccess: () => {
          setImage(null)
          setNote('')
          setDone(true)
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Öğün fotoğrafı</Eyebrow>
      <Body muted>Tabağının fotoğrafını koçun görür; porsiyonları buna göre yorumlar.</Body>
      <DateChips value={eatenOn} onChange={setEatenOn} />
      <ChipRow label="Öğün">
        {MEAL_SLOTS.map((entry) => (
          <Chip key={entry.value} label={entry.label} selected={entry.value === slot} onPress={() => setSlot(entry.value)} />
        ))}
      </ChipRow>
      <PhotoField image={image} onChange={setImage} />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} maxLength={500} />
      {upload.isError ? <ErrorText>Yüklenemedi: {upload.error.message}</ErrorText> : null}
      {done ? <Notice tone="success">Öğün fotoğrafın yüklendi.</Notice> : null}
      <Button label="Yükle" onPress={submit} busy={upload.isPending} disabled={!slot || !image} />
    </Card>
  )
}

/** The photos of the last days, newest first; the member (or the coach) can delete one. */
export function MealPhotoList({ memberId, limit = 30 }: { memberId?: string; limit?: number }) {
  const { list, remove, thumbOf, token } = useMealPhotos(memberId)
  if (list.isLoading) return <Loading />
  if (list.isError) return <ErrorText>{list.error.message}</ErrorText>
  const photos = [...(list.data ?? [])].sort((a, b) => b.eatenOn.localeCompare(a.eatenOn) || b.createdAt.localeCompare(a.createdAt)).slice(0, limit)
  if (photos.length === 0) return <Body muted>Öğün fotoğrafı yok.</Body>
  return (
    <View style={{ gap: space.sm }}>
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      <View style={styles.grid}>
        {photos.map((photo) => (
          <View key={photo.id} style={styles.cell}>
            <Image
              source={{ uri: thumbOf(photo.id), headers: { Authorization: `Bearer ${token}` } }}
              style={styles.image}
              resizeMode="cover"
              accessibilityLabel={`${slotLabel(photo.slot)}, ${dayText(photo.eatenOn)}`}
            />
            <Text style={styles.caption} numberOfLines={1}>
              {slotLabel(photo.slot)} · {dayText(photo.eatenOn)}
            </Text>
            {photo.note ? (
              <Text style={styles.note} numberOfLines={3}>
                {photo.note}
              </Text>
            ) : null}
            <TextLink label="Sil" onPress={() => confirmDelete('Fotoğrafı sil', 'Bu öğün fotoğrafı silinsin mi?', () => remove.mutate(photo.id))} />
          </View>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '47%', gap: 4 },
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
  caption: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
})
