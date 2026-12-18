import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Alert, Linking, StyleSheet, View } from 'react-native'

import { confirmDelete } from '@/components/LogParts'
import { MessageThread } from '@/components/MessageThread'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, Empty, ErrorText, Eyebrow, Field, Loading, Screen, Segmented, TextLink, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { dateTimeText } from '@/lib/dates'
import { MESSAGE_TOPICS, byDay, formCheckError, isWebLink, slotDay, slotTime, youtubeUrl } from '@/lib/inbox'
import {
  useAppointments,
  useBooking,
  useCreateFormCheck,
  useDeleteFormCheck,
  useFormChecks,
  useMessages,
  MESSAGES,
  useSendMessage,
  useSendPhotoMessage,
  useSendVoiceMessage,
  useUnreadMessages,
} from '@/lib/inboxQueries'
import { colors, radius, space } from '@/lib/theme'

type Tab = 'mesaj' | 'form' | 'randevu'

function tabOf(value: string | undefined): Tab {
  return value === 'form' || value === 'randevu' ? value : 'mesaj'
}

/**
 * "Mesajlar": the conversation with the coach, a lift's video sent for the coach to look at (a link: nothing is
 * uploaded from the phone), and the coach's open call times. A notification can open a tab directly (?sekme=form).
 */
export default function Messages() {
  const { sekme } = useLocalSearchParams<{ sekme?: string }>()
  // The tab follows the address (a notification opens ?sekme=form) until the member picks another one.
  const [picked, setPicked] = useState<{ sekme: string | undefined; tab: Tab } | null>(null)
  const tab = picked && picked.sekme === sekme ? picked.tab : tabOf(sekme)
  const setTab = (next: Tab) => setPicked({ sekme, tab: next })
  const session = useMemberSession()
  if (!session) return null
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Mesajlar</Eyebrow>
        <Title>Koçuna yaz</Title>
      </View>
      <Segmented
        options={[
          { value: 'mesaj', label: 'Mesaj' },
          { value: 'form', label: 'Hareket formu' },
          { value: 'randevu', label: 'Randevu' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'mesaj' ? <Conversation token={session.token} /> : null}
      {tab === 'form' ? <FormChecks /> : null}
      {tab === 'randevu' ? <Appointments /> : null}
    </Screen>
  )
}

function Conversation({ token }: { token: string }) {
  const messages = useMessages()
  const unread = useUnreadMessages()
  const send = useSendMessage()
  const sendPhoto = useSendPhotoMessage('/api/member/messages/attachments', MESSAGES)
  const sendVoice = useSendVoiceMessage('/api/member/messages/attachments', MESSAGES)
  const consented = Boolean(useMemberSession()?.member.healthDataConsentAt)
  const [draft, setDraft] = useState('')
  if (messages.isLoading) return <Loading />
  if (messages.isError) return <ErrorText>{messages.error.message}</ErrorText>
  return (
    <View style={{ gap: space.md }}>
      <Card style={styles.coach}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>K</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.coachName}>Koçun</Text>
          <Body muted>{unread.data && unread.data.unread > 0 ? `${unread.data.unread} yeni yanıtın var.` : 'Yazdıklarını koçun okuyup buradan yanıtlar.'}</Body>
        </View>
      </Card>
      <View style={styles.topics}>
        {MESSAGE_TOPICS.map((topic) => (
          <Chip key={topic.label} label={topic.label} selected={draft.startsWith(topic.draft)} onPress={() => setDraft(topic.draft)} />
        ))}
      </View>
      <MessageThread
        messages={messages.data ?? []}
        me="MEMBER"
        token={token}
        attachmentPath={(id) => `/api/member/messages/${id}/attachment`}
        onSend={(body, done) => send.mutate(body, { onSuccess: done })}
        sending={send.isPending}
        sendError={send.isError ? send.error.message : null}
        draft={draft}
        onDraft={setDraft}
        placeholder="Koçuna yaz…"
        // A photo of the member is health data: only with the consent (the server refuses it otherwise).
        photo={
          consented
            ? {
                onSend: (image, caption, done) => sendPhoto.mutate({ image, caption }, { onSuccess: done }),
                sending: sendPhoto.isPending,
                error: sendPhoto.isError ? sendPhoto.error.message : null,
              }
            : undefined
        }
        // A voice message is not health data: the server takes it without the consent.
        voice={{
          onSend: (uri, seconds, done) => sendVoice.mutate({ uri, seconds }, { onSuccess: done }),
          sending: sendVoice.isPending,
          error: sendVoice.isError ? sendVoice.error.message : null,
        }}
      />
    </View>
  )
}

function FormChecks() {
  const checks = useFormChecks()
  const create = useCreateFormCheck()
  const remove = useDeleteFormCheck()
  const [exerciseName, setExerciseName] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = () => {
    const problem = formCheckError(exerciseName, videoUrl)
    setError(problem)
    if (problem) return
    create.mutate(
      { exerciseName: exerciseName.trim(), videoUrl: videoUrl.trim(), note: note.trim() || null },
      {
        onSuccess: () => {
          setExerciseName('')
          setVideoUrl('')
          setNote('')
        },
      },
    )
  }

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.md }}>
        <Text style={styles.coachName}>Hareket formunu gönder</Text>
        <Body muted>
          1. Hareketi yandan ya da önden, tüm vücudun görünecek şekilde 1–3 tekrar çek.{'\n'}2. Videoyu YouTube'a "Liste dışı" olarak yükle;
          yalnızca bağlantıyı bilen izleyebilir.{'\n'}3. Bağlantıyı aşağıya yapıştır.
        </Body>
        <Field label="Hareket *" value={exerciseName} onChangeText={setExerciseName} maxLength={120} placeholder="örn. Squat" />
        <Field label="Video bağlantısı *" value={videoUrl} onChangeText={setVideoUrl} autoCapitalize="none" keyboardType="url" placeholder="https://youtu.be/…" />
        <Field label="Notun" value={note} onChangeText={setNote} maxLength={1000} placeholder="Neye bakmasını istiyorsun?" />
        {error ? <ErrorText>{error}</ErrorText> : null}
        {create.isError ? <ErrorText>Gönderilemedi: {create.error.message}</ErrorText> : null}
        <Button label="Gönder" onPress={submit} busy={create.isPending} />
      </Card>
      {checks.isLoading ? <Loading /> : null}
      {checks.isError ? <ErrorText>{checks.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      {checks.data?.length === 0 ? <Empty title="Henüz gönderdiğin bir video yok" /> : null}
      {checks.data?.map((check) => (
        <Card key={check.id} style={{ gap: space.sm }}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.coachName}>{check.exerciseName}</Text>
              <Text style={styles.muted}>{dateTimeText(check.createdAt)}</Text>
            </View>
            <TextLink
              label="Sil"
              onPress={() => confirmDelete('Videoyu sil', `"${check.exerciseName}" isteğini silmek istediğine emin misin?`, () => remove.mutate(check.id))}
            />
          </View>
          {check.video ? <TextLink label="Videoyu aç" onPress={() => void Linking.openURL(youtubeUrl(check.video!))} /> : null}
          {check.note ? <Body muted>{check.note}</Body> : null}
          {check.coachReply ? (
            <View style={styles.reply}>
              <Text style={styles.replyLabel}>Koçun yanıtı{check.coachRepliedAt ? ` · ${dateTimeText(check.coachRepliedAt)}` : ''}</Text>
              <Text style={styles.replyText}>{check.coachReply}</Text>
            </View>
          ) : (
            <Text style={styles.muted}>Koçun henüz yanıtlamadı.</Text>
          )}
        </Card>
      ))}
    </View>
  )
}

function Appointments() {
  const appointments = useAppointments()
  const booking = useBooking()
  if (appointments.isLoading) return <Loading />
  if (appointments.isError) return <ErrorText>{appointments.error.message}</ErrorText>
  const { open, mine } = appointments.data ?? { open: [], mine: [] }
  return (
    <View style={{ gap: space.lg }}>
      {booking.isError ? <ErrorText>{booking.error.message}</ErrorText> : null}
      <Eyebrow>Randevularım</Eyebrow>
      {mine.length === 0 ? <Body muted>Alınmış bir randevun yok.</Body> : null}
      {mine.map((slot) => (
        <Card key={slot.id} style={{ gap: space.sm }}>
          <Text style={styles.coachName}>
            {slotDay(slot.startsAt)} · {slotTime(slot.startsAt)}
          </Text>
          <Text style={styles.muted}>{slot.durationMinutes} dakika</Text>
          {isWebLink(slot.meetingLink) ? (
            <TextLink label="Görüşmeye katıl" onPress={() => void Linking.openURL(slot.meetingLink!.trim())} />
          ) : slot.meetingLink ? (
            <Body muted>{slot.meetingLink}</Body>
          ) : (
            <Body muted>Görüşme bağlantısını koçun ekleyecek.</Body>
          )}
          <Button
            label="Randevuyu iptal et"
            variant="ghost"
            busy={booking.isPending}
            onPress={() =>
              Alert.alert('Randevuyu iptal et', 'Bu saat yeniden boşa çıkar.', [
                { text: 'Vazgeç', style: 'cancel' },
                { text: 'İptal et', style: 'destructive', onPress: () => booking.mutate({ id: slot.id, book: false }) },
              ])
            }
          />
        </Card>
      ))}
      <Eyebrow>Boş saatler</Eyebrow>
      {open.length === 0 ? <Empty title="Şu an boş saat yok">Koçun yeni saat açtığında burada görünür.</Empty> : null}
      {byDay(open).map((group) => (
        <View key={group.day} style={{ gap: space.sm }}>
          <Text style={styles.coachName}>{group.day}</Text>
          <View style={styles.topics}>
            {group.slots.map((slot) => (
              <Chip
                key={slot.id}
                label={`${slotTime(slot.startsAt)} · ${slot.durationMinutes} dk`}
                selected={false}
                onPress={() =>
                  Alert.alert('Randevu al', `${slotDay(slot.startsAt)} ${slotTime(slot.startsAt)} için ${slot.durationMinutes} dakikalık görüşme alınsın mı?`, [
                    { text: 'Vazgeç', style: 'cancel' },
                    { text: 'Randevu al', onPress: () => booking.mutate({ id: slot.id, book: true }) },
                  ])
                }
              />
            ))}
          </View>
        </View>
      ))}
      {open.length > 0 ? <Body muted>Bir saate dokun, onaylayınca randevun alınır; Randevularım'dan iptal edebilirsin.</Body> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  coach: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: 'rgba(255, 107, 44, 0.3)' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.canvas, fontSize: 18, fontWeight: '900' },
  coachName: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  topics: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  muted: { color: colors.textSecondary, fontSize: 13 },
  reply: { gap: 4, backgroundColor: colors.surfaceElevated, borderRadius: radius.md, padding: space.md },
  replyLabel: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  replyText: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
})
