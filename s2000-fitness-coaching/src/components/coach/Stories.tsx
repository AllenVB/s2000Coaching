import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native'

import { choosePhoto } from '@/components/PhotoPicker'
import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Eyebrow, Field, Loading, TextLink } from '@/components/ui'
import { useApi } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import {
  useAddStoryPhoto,
  useCreateStory,
  useDeleteStory,
  useRemoveStoryPhoto,
  useStories,
  useStoryAction,
  useStudentPhotos,
  useUpdateStory,
} from '@/lib/coachQueries'
import { dayText, monthText, todayIso } from '@/lib/dates'
import { imagePart } from '@/lib/images'
import { colors, radius, space } from '@/lib/theme'
import { PHOTO_POSES, type Member, type ProgressPhoto } from '@/types/member'
import { STORY_STATUS, type Story } from '@/types/story'

/** "Ayşe Yılmaz" → "Ayşe Y.": a shortened name is the safer default for a public page. */
function shortName(fullName: string): string {
  const [first, ...rest] = fullName.trim().split(/\s+/)
  return rest.length > 0 ? `${first} ${rest[rest.length - 1][0]}.` : first
}

const TONE: Record<string, string> = { success: colors.success, warning: colors.warning, error: colors.error, muted: colors.textSecondary }

/**
 * "Değişimler" (website: MemberChangesTab): the student's real photos and story for the public site. Published only
 * with the student's own explicit consent, given from their own account and taken back whenever they like.
 */
export function Stories({ member, token }: { member: Member; token: string }) {
  const stories = useStories()
  const consented = Boolean(member.healthDataConsentAt)
  const own = (stories.data ?? []).filter((story) => story.memberId === member.id)
  return (
    <View style={{ gap: space.lg }}>
      <Body muted>
        Öğrencinin gerçek fotoğraf ve hikâyesi; yalnızca öğrencinin açık onayıyla yayınlanır. Onay öğrencinin kendi hesabından verilir ve
        istediği an geri çekilebilir.
      </Body>
      {consented ? <NewStory member={member} token={token} /> : <Body muted>Öğrenci sağlık verisi rızası vermediği için fotoğraflarından hikâye hazırlanamaz.</Body>}
      {stories.isLoading ? <Loading /> : null}
      {stories.isError ? <ErrorText>{stories.error.message}</ErrorText> : null}
      {stories.data && own.length === 0 ? <Empty title="Bu öğrenci için henüz hikâye yok" /> : null}
      {own.map((story) => (
        <StoryCard key={story.id} story={story} member={member} token={token} />
      ))}
    </View>
  )
}

function photoUri(id: string, kind: 'progress' | 'story') {
  return `${API_BASE_URL}${kind === 'progress' ? `/api/admin/photos/${id}/content` : `/api/admin/success-story-photos/${id}/content`}`
}

/** The student's progress photos to pick from; a picked one is copied (and cleaned) into the story. */
function PhotoPicker({ photos, picked, onToggle, token }: { photos: ProgressPhoto[]; picked: Set<string>; onToggle: (photo: ProgressPhoto) => void; token: string }) {
  if (photos.length === 0) return <Body muted>Öğrencinin ilerleme fotoğrafı yok.</Body>
  const sorted = [...photos].sort((a, b) => a.takenOn.localeCompare(b.takenOn))
  return (
    <View style={styles.grid}>
      {sorted.map((photo) => {
        const on = picked.has(photo.id)
        return (
          <Pressable
            key={photo.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(photo)}
            style={[styles.cell, styles.pick, on && { borderColor: colors.primary }]}
          >
            <Image source={{ uri: photoUri(photo.id, 'progress'), headers: { Authorization: `Bearer ${token}` } }} resizeMode="cover" style={styles.photo} />
            <Text style={styles.small} numberOfLines={2}>
              {on ? '✓ ' : ''}
              {monthText(photo.takenOn.slice(0, 7))} · {PHOTO_POSES.find((pose) => pose.value === photo.pose)?.label ?? photo.pose}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function NewStory({ member, token }: { member: Member; token: string }) {
  const create = useCreateStory()
  const photos = useStudentPhotos(member.id, true)
  const [title, setTitle] = useState('')
  const [displayName, setDisplayName] = useState(shortName(member.fullName))
  const [quote, setQuote] = useState('')
  const [body, setBody] = useState('')
  const [picked, setPicked] = useState<Map<string, string>>(new Map())
  const ready = title.trim() !== '' && body.trim() !== '' && displayName.trim() !== '' && picked.size > 0

  const toggle = (photo: ProgressPhoto) =>
    setPicked((current) => {
      const next = new Map(current)
      if (next.has(photo.id)) next.delete(photo.id)
      else next.set(photo.id, monthText(photo.takenOn.slice(0, 7)))
      return next
    })

  const submit = () =>
    create.mutate(
      {
        memberId: member.id,
        title: title.trim(),
        quote: quote.trim() || null,
        body: body.trim(),
        displayName: displayName.trim(),
        photos: [...picked].map(([progressPhotoId, caption]) => ({ progressPhotoId, caption: caption || 'Fotoğraf' })),
      },
      {
        onSuccess: () => {
          setTitle('')
          setQuote('')
          setBody('')
          setPicked(new Map())
        },
      },
    )

  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Yeni hikâye</Eyebrow>
      {photos.isLoading ? <Loading /> : null}
      {photos.data ? <PhotoPicker photos={photos.data} picked={new Set(picked.keys())} onToggle={toggle} token={token} /> : null}
      <Field label="Başlık *" value={title} onChangeText={setTitle} maxLength={160} placeholder="Örn: 16 haftada -12 kg" />
      <Field label="Sitede görünecek ad *" value={displayName} onChangeText={setDisplayName} maxLength={80} />
      <Body muted>Tam ad yerine kısaltma önerilir; öğrenci onay ekranında görür.</Body>
      <Field label="Öğrencinin kendi cümlesi" value={quote} onChangeText={setQuote} maxLength={400} />
      <Field label="Hikâye *" value={body} onChangeText={setBody} maxLength={5000} multiline />
      <Body muted>Yalnızca gerçek ve öğrencinin onaylayacağı bilgileri yaz.</Body>
      {create.isError ? <ErrorText>{create.error.message}</ErrorText> : null}
      <Button label="Taslak oluştur" onPress={submit} busy={create.isPending} disabled={!ready} />
    </Card>
  )
}

function StoryCard({ story, member, token }: { story: Story; member: Member; token: string }) {
  const action = useStoryAction()
  const remove = useDeleteStory()
  const removePhoto = useRemoveStoryPhoto()
  const [editing, setEditing] = useState(false)
  const status = STORY_STATUS[story.status]
  const locked = story.status === 'DECLINED' || story.status === 'REVOKED'

  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Text style={[styles.title, { flex: 1 }]}>{story.title}</Text>
        <Text style={[styles.status, { color: TONE[status.tone] }]}>{status.label}</Text>
      </View>
      <Text style={styles.small}>Sitede: {story.displayName}</Text>
      {story.photos.length > 0 ? (
        <View style={styles.grid}>
          {story.photos.map((photo) => (
            <View key={photo.id} style={styles.cell}>
              <Image source={{ uri: photoUri(photo.id, 'story'), headers: { Authorization: `Bearer ${token}` } }} resizeMode="cover" style={styles.photo} />
              <Text style={styles.small}>{photo.caption}</Text>
              {!locked ? <TextLink label="Kaldır" onPress={() => removePhoto.mutate(photo.id)} /> : null}
            </View>
          ))}
        </View>
      ) : null}
      {removePhoto.isError ? <ErrorText>{removePhoto.error.message}</ErrorText> : null}
      {!locked ? <AddPhotos story={story} member={member} token={token} /> : null}
      {editing ? (
        <EditStory story={story} onDone={() => setEditing(false)} />
      ) : (
        <>
          {story.quote ? <Text style={[styles.body, { fontStyle: 'italic' }]}>“{story.quote}”</Text> : null}
          <Text style={styles.body}>{story.body}</Text>
        </>
      )}
      {story.consentAt ? <Text style={[styles.small, { color: colors.success }]}>Öğrenci {dayText(story.consentAt.slice(0, 10))} tarihinde onayladı.</Text> : null}
      {story.status === 'DRAFT' ? (
        <Button label="Öğrenciye onaya gönder" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'send-for-consent' })} />
      ) : null}
      {story.status === 'CONSENTED' ? <Button label="Yayınla" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'publish' })} /> : null}
      {story.status === 'PUBLISHED' ? (
        <Button label="Yayından kaldır" variant="secondary" busy={action.isPending} onPress={() => action.mutate({ id: story.id, action: 'unpublish' })} />
      ) : null}
      {action.isError ? <ErrorText>{action.error.message}</ErrorText> : null}
      <View style={styles.links}>
        {!locked && !editing ? <TextLink label="Düzenle" onPress={() => setEditing(true)} /> : null}
        <TextLink
          label="Sil"
          onPress={() =>
            Alert.alert('Hikâyeyi sil', 'Bu hikâye ve fotoğraf kopyaları silinsin mi? Yayındaysa siteden de kalkar.', [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Evet, sil', style: 'destructive', onPress: () => remove.mutate(story.id) },
            ])
          }
        />
      </View>
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
    </Card>
  )
}

function EditStory({ story, onDone }: { story: Story; onDone: () => void }) {
  const update = useUpdateStory()
  const [title, setTitle] = useState(story.title)
  const [displayName, setDisplayName] = useState(story.displayName)
  const [quote, setQuote] = useState(story.quote ?? '')
  const [body, setBody] = useState(story.body)
  return (
    <View style={{ gap: space.sm }}>
      <Field label="Başlık" value={title} onChangeText={setTitle} maxLength={160} />
      <Field label="Görünen ad" value={displayName} onChangeText={setDisplayName} maxLength={80} />
      <Field label="Öğrencinin cümlesi" value={quote} onChangeText={setQuote} maxLength={400} />
      <Field label="Hikâye" value={body} onChangeText={setBody} maxLength={5000} multiline />
      {story.status !== 'DRAFT' ? (
        <Text style={[styles.small, { color: colors.warning }]}>
          Değişiklik kaydedilirse öğrencinin onayı geçersiz olur ve hikâye taslağa döner; yeniden onaya göndermen gerekir.
        </Text>
      ) : null}
      {update.isError ? <ErrorText>{update.error.message}</ErrorText> : null}
      <Button
        label="Kaydet"
        busy={update.isPending}
        onPress={() =>
          update.mutate(
            { id: story.id, input: { title: title.trim(), displayName: displayName.trim(), quote: quote.trim() || null, body: body.trim() } },
            { onSuccess: onDone },
          )
        }
      />
      <Button label="Vazgeç" variant="ghost" onPress={onDone} />
    </View>
  )
}

/** More photos for a story: from the student's gallery, or one from the coach's own phone. */
function AddPhotos({ story, member, token }: { story: Story; member: Member; token: string }) {
  const [open, setOpen] = useState(false)
  const photos = useStudentPhotos(member.id, open && Boolean(member.healthDataConsentAt))
  const add = useAddStoryPhoto()
  const request = useApi()
  const queryClient = useQueryClient()
  const [problem, setProblem] = useState<string | null>(null)
  const upload = useMutation({
    mutationFn: (image: Parameters<typeof imagePart>[0]) => {
      const body = new FormData()
      body.append('file', imagePart(image, 'hikaye') as unknown as Blob)
      const takenOn = todayIso()
      body.append('takenOn', takenOn)
      body.append('caption', monthText(takenOn.slice(0, 7)))
      return request<Story>(`/api/admin/success-stories/${story.id}/photo-uploads`, { method: 'POST', body })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['coach', 'stories'] }),
  })
  if (!open) return <TextLink label="Fotoğraf ekle" onPress={() => setOpen(true)} />
  return (
    <View style={{ gap: space.sm }}>
      {photos.isLoading ? <Loading /> : null}
      {photos.data ? (
        <PhotoPicker
          photos={photos.data}
          picked={new Set()}
          token={token}
          onToggle={(photo) => add.mutate({ id: story.id, progressPhotoId: photo.id, caption: monthText(photo.takenOn.slice(0, 7)) })}
        />
      ) : null}
      <Button
        label="Telefonumdan fotoğraf yükle"
        variant="secondary"
        busy={upload.isPending}
        onPress={() => {
          setProblem(null)
          choosePhoto((image) => upload.mutate(image), setProblem)
        }}
      />
      {problem ? <ErrorText>{problem}</ErrorText> : null}
      {add.isError ? <ErrorText>{add.error.message}</ErrorText> : null}
      {upload.isError ? <ErrorText>{upload.error.message}</ErrorText> : null}
      <TextLink label="Kapat" onPress={() => setOpen(false)} />
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  status: { fontSize: 12, fontWeight: '800', maxWidth: '45%', textAlign: 'right' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  links: { flexDirection: 'row', gap: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '47%', gap: 4 },
  pick: { borderWidth: 2, borderColor: 'transparent', borderRadius: radius.md, padding: 2 },
  photo: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
})
