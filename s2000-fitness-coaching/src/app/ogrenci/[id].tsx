import { Redirect, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'

import { Analysis } from '@/components/coach/Analysis'
import { CheckIns } from '@/components/coach/CheckIns'
import { Stories } from '@/components/coach/Stories'
import { StudentDetails } from '@/components/coach/StudentDetails'
import { StudentPlans } from '@/components/coach/StudentPlans'
import { ChipRow, confirmDelete } from '@/components/LogParts'
import { MealPhotoList } from '@/components/MealPhotos'
import { MessageThread } from '@/components/MessageThread'
import { PhotoGrid, RecordCard, Trends } from '@/components/RecordViews'
import { Text, TextInput } from '@/components/Text'
import { WeeklyNutritionAlbum } from '@/components/WeeklyNutrition'
import { Body, Button, Card, Chip, Empty, ErrorText, Eyebrow, Loading, Page, Pill, Row, TextLink } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import {
  useAddNote,
  useDeleteMeasurement,
  useDeleteNote,
  useReactToWorkout,
  useReplyToFormCheck,
  useSendCoachMessage,
  useStudent,
  useStudentActivity,
  useStudentCardioPlans,
  useStudentFormChecks,
  useStudentIntake,
  useStudentMeasurements,
  useStudentMessages,
  useStudentNotes,
  useStudentNutritionPlans,
  useStudentPhotos,
  useStudentRecords,
  useStudentStats,
  useStudentTrainingPlans,
  useStudentWorkouts,
} from '@/lib/coachQueries'
import { amountText, dateTimeText, dayText, todayIso } from '@/lib/dates'
import { youtubeUrl } from '@/lib/inbox'
import { useSendPhotoMessage, useSendVoiceMessage } from '@/lib/inboxQueries'
import { homeOf } from '@/lib/session'
import { dateText } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { exercisesOf, formatMonth, groupByMonth, recentLogs, setText } from '@/shared/workoutStats'
import { DAY_TYPES } from '@/types/intake'
import type { Measurement } from '@/types/measurement'
import { formatMemberNumber, genderLabel, type Member } from '@/types/member'
import { WORKOUT_REACTIONS, type WorkoutLog } from '@/types/training'

const SECTIONS = [
  { value: 'genel', label: 'Genel' },
  { value: 'bilgiler', label: 'Bilgiler' },
  { value: 'planlar', label: 'Planlar' },
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'gunluk', label: 'Beslenme & kardiyo' },
  { value: 'olculer', label: 'Ölçüler' },
  { value: 'haftalik', label: 'Haftalık takip' },
  { value: 'analiz', label: 'Analiz' },
  { value: 'degisim', label: 'Değişimler' },
  { value: 'mesaj', label: 'Mesaj' },
  { value: 'form', label: 'Form' },
  { value: 'notlar', label: 'Notlar' },
] as const

type Section = (typeof SECTIONS)[number]['value']

function sectionOf(value: string | undefined): Section {
  return SECTIONS.find((section) => section.value === value)?.value ?? 'genel'
}

/**
 * One student's file for the coach (website: /yonetim/ogrenciler/:id): details, plans (read only; built on the website's
 * panel), workouts (with a reaction), food and cardio, figures and photos, weekly check-ins, analysis, success stories,
 * messages, form checks and private notes. Health data is shown only when the student has given the consent.
 */
export default function StudentFile() {
  const { id, bolum } = useLocalSearchParams<{ id: string; bolum?: string }>()
  const { session } = useAuth()
  const [picked, setPicked] = useState<{ bolum: string | undefined; section: Section } | null>(null)
  const section = picked && picked.bolum === bolum ? picked.section : sectionOf(bolum)
  const student = useStudent(id ?? '')
  if (session === undefined) return null
  if (session?.role !== 'coach') return <Redirect href={homeOf(session)} />
  const member = student.data

  return (
    <Page onRefresh={() => void student.refetch()} refreshing={student.isRefetching}>
      <Stack.Screen options={{ title: member?.fullName ?? 'Öğrenci' }} />
      {student.isLoading ? <Loading /> : null}
      {student.isError ? <ErrorText>{student.error.message}</ErrorText> : null}
      {member ? (
        <>
          <ChipRow label="Bölüm">
            {SECTIONS.map((entry) => (
              <Chip key={entry.value} label={entry.label} selected={entry.value === section} onPress={() => setPicked({ bolum, section: entry.value })} />
            ))}
          </ChipRow>
          {section === 'genel' ? <Overview member={member} /> : null}
          {section === 'bilgiler' ? <StudentDetails member={member} /> : null}
          {section === 'planlar' ? <StudentPlans memberId={member.id} /> : null}
          {section === 'antrenman' ? <Workouts memberId={member.id} /> : null}
          {section === 'gunluk' ? <DailyLogs member={member} /> : null}
          {section === 'olculer' ? <Figures member={member} token={session.token} /> : null}
          {section === 'haftalik' ? <CheckIns memberId={member.id} consented={consentOf(member)} /> : null}
          {section === 'analiz' ? consentOf(member) ? <Analysis memberId={member.id} consented /> : <NoConsent /> : null}
          {section === 'degisim' ? <Stories member={member} token={session.token} /> : null}
          {section === 'mesaj' ? <Conversation memberId={member.id} token={session.token} /> : null}
          {section === 'form' ? <FormChecks memberId={member.id} /> : null}
          {section === 'notlar' ? <Notes memberId={member.id} /> : null}
        </>
      ) : null}
    </Page>
  )
}

function consentOf(member: Member): boolean {
  return Boolean(member.healthDataConsentAt)
}

function NoConsent() {
  return <Empty title="Sağlık verisi rızası yok">Öğrenci açık rıza vermediği için ölçü, fotoğraf, beslenme ve kardiyo kayıtları gösterilmez.</Empty>
}

/* ---------- Genel ---------- */

function Overview({ member }: { member: Member }) {
  const training = useStudentTrainingPlans(member.id)
  const nutrition = useStudentNutritionPlans(member.id)
  const cardio = useStudentCardioPlans(member.id)
  const workouts = useStudentWorkouts(member.id)
  const consented = consentOf(member)
  const lastWorkout = [...(workouts.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn))[0]
  const active = <T extends { active?: boolean; name: string }>(plans: T[] | undefined) => plans?.find((plan) => plan.active)?.name ?? '—'

  return (
    <View style={{ gap: space.lg }}>
      {member.deletionRequestedAt ? (
        <Card style={{ borderColor: colors.error, gap: space.xs }}>
          <Text style={styles.title}>Hesap silme talebi</Text>
          <Body muted>{dateText(member.deletionRequestedAt)} tarihinde istedi; hesabı 30 gün içinde silmen gerekiyor (web panelinden).</Body>
        </Card>
      ) : null}
      <Card style={{ gap: space.sm }}>
        <View style={styles.head}>
          <Text style={[styles.title, { flex: 1 }]}>{formatMemberNumber(member.memberNumber)}</Text>
          <Pill label={member.status === 'ACTIVE' ? 'Aktif' : 'Onay bekliyor'} tone={member.status === 'ACTIVE' ? 'success' : 'muted'} />
        </View>
        <Row label="E-posta" value={member.email} />
        <Row label="Telefon" value={member.phone || '—'} />
        <Row label="Cinsiyet" value={genderLabel(member.gender)} />
        <Row label="Yaş" value={member.age != null ? String(member.age) : '—'} />
        <Row label="Sağlık verisi rızası" value={member.healthDataConsentAt ? dateText(member.healthDataConsentAt) : 'Yok'} />
        {consented ? <Row label="Boy" value={member.heightCm != null ? `${member.heightCm} cm` : '—'} /> : null}
        {consented ? <Row label="Kilo" value={member.weightKg != null ? `${amountText(member.weightKg)} kg` : '—'} /> : null}
        {member.sportsBackground ? <Body muted>Spor geçmişi: {member.sportsBackground}</Body> : null}
      </Card>
      <Card style={{ gap: space.sm }}>
        <Eyebrow>Planları</Eyebrow>
        {training.isLoading ? <Loading /> : null}
        <Row label="Antrenman" value={active(training.data)} />
        <Row label="Beslenme" value={active(nutrition.data)} />
        <Row label="Kardiyo" value={active(cardio.data)} />
        <Row label="Son antrenman" value={lastWorkout ? `${dayText(lastWorkout.performedOn)} · ${lastWorkout.dayName}` : '—'} />
        <Body muted>Plan hazırlamak ve değiştirmek web sitesindeki yönetim panelinde.</Body>
      </Card>
    </View>
  )
}

/* ---------- Antrenman ---------- */

function Workouts({ memberId }: { memberId: string }) {
  const logs = useStudentWorkouts(memberId)
  const stats = useStudentStats(memberId)
  if (logs.isLoading) return <Loading />
  if (logs.isError) return <ErrorText>{logs.error.message}</ErrorText>
  const recent = recentLogs(logs.data ?? [], todayIso(), 3)
  return (
    <View style={{ gap: space.lg }}>
      {recent.length === 0 ? <Empty title="Son 3 ayda antrenman kaydı yok" /> : null}
      {groupByMonth(recent).map(({ month, logs: monthLogs }) => (
        <View key={month} style={{ gap: space.md }}>
          <Eyebrow muted>{`${formatMonth(month)} · ${monthLogs.length} antrenman`}</Eyebrow>
          {monthLogs.map((log) => (
            <WorkoutCard key={log.id} log={log} memberId={memberId} />
          ))}
        </View>
      ))}
      {stats.data && stats.data.exercises.length > 0 ? (
        <View style={{ gap: space.md }}>
          <Eyebrow>Rekorlar ve öneriler</Eyebrow>
          {stats.data.exercises.map((exercise) => (
            <Card key={exercise.exerciseId} style={{ gap: space.xs }}>
              <Text style={styles.title}>{exercise.name}</Text>
              <Text style={styles.muted}>
                {exercise.sessions} seans
                {exercise.best ? ` · en iyi ${exercise.best.reps} × ${amountText(exercise.best.weightKg)} kg (1TM ~${amountText(exercise.best.estimatedOneRepMaxKg)} kg)` : ''}
              </Text>
              {exercise.suggestion.kind !== 'INSUFFICIENT' ? <Text style={styles.line}>{exercise.suggestion.text}</Text> : null}
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** A logged workout, with the coach's emoji and one-line comment underneath (tap an emoji again to take it back). */
function WorkoutCard({ log, memberId }: { log: WorkoutLog; memberId: string }) {
  const react = useReactToWorkout(memberId)
  const [comment, setComment] = useState(log.coachComment ?? '')
  const save = (reaction: string | null) =>
    react.mutate({ workoutLogId: log.id, reaction, comment: comment.trim() || null })
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{log.dayName}</Text>
      <Text style={styles.muted}>{dayText(log.performedOn)}</Text>
      {exercisesOf(log).map((exercise) => (
        <Text key={exercise.name} style={styles.line}>
          <Text style={{ fontWeight: '700' }}>{exercise.name}: </Text>
          {exercise.sets.map(setText).join(' · ')}
        </Text>
      ))}
      {log.note ? <Body muted>Not: {log.note}</Body> : null}
      <View style={styles.reactions}>
        {WORKOUT_REACTIONS.map((emoji) => (
          <Chip key={emoji} label={emoji} selected={log.coachReaction === emoji} onPress={() => save(log.coachReaction === emoji ? null : emoji)} />
        ))}
      </View>
      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder="Kısa yorum (öğrenci görür)"
        placeholderTextColor={colors.textMuted}
        maxLength={280}
        style={styles.input}
        onSubmitEditing={() => save(log.coachReaction ?? null)}
        returnKeyType="send"
      />
      {comment.trim() !== (log.coachComment ?? '') ? (
        <Button label="Yorumu kaydet" variant="secondary" busy={react.isPending} onPress={() => save(log.coachReaction ?? null)} />
      ) : null}
      {react.isError ? <ErrorText>{react.error.message}</ErrorText> : null}
    </Card>
  )
}

/* ---------- Beslenme & kardiyo ---------- */

function DailyLogs({ member }: { member: Member }) {
  const consented = consentOf(member)
  const intake = useStudentIntake(member.id, consented)
  const activity = useStudentActivity(member.id, consented)
  if (!consented) return <NoConsent />
  if (intake.isLoading || activity.isLoading) return <Loading />
  const intakeRows = [...(intake.data ?? [])].sort((a, b) => b.consumedOn.localeCompare(a.consumedOn)).slice(0, 30)
  const activityRows = [...(activity.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn)).slice(0, 30)
  return (
    <View style={{ gap: space.lg }}>
      {intake.isError ? <ErrorText>{intake.error.message}</ErrorText> : null}
      <Eyebrow>Beslenme (son 30 kayıt)</Eyebrow>
      {intakeRows.length === 0 ? <Body muted>Beslenme kaydı yok.</Body> : null}
      {intakeRows.map((row) => (
        <Card key={row.id} style={{ gap: space.xs }}>
          <Text style={styles.title}>
            {dayText(row.consumedOn)}
            {row.dayType ? ` · ${DAY_TYPES.find((type) => type.value === row.dayType)?.label.replace(' günü', '') ?? ''}` : ''}
          </Text>
          <Row label="Kalori" value={`${amountText(row.calories)} kcal`} />
          <Row label="K / Y / P (g)" value={[row.carbsG, row.fatG, row.proteinG].map((value) => value ?? '—').join(' / ')} />
          <Row label="Su" value={row.waterLiters != null ? `${amountText(row.waterLiters)} L` : '—'} />
        </Card>
      ))}
      <Eyebrow>Öğün fotoğrafları</Eyebrow>
      <MealPhotoList memberId={member.id} />
      <Eyebrow>Haftalık özet ve fotoğraf</Eyebrow>
      <WeeklyNutritionAlbum memberId={member.id} />
      {activity.isError ? <ErrorText>{activity.error.message}</ErrorText> : null}
      <Eyebrow>Adım ve kardiyo (son 30 kayıt)</Eyebrow>
      {activityRows.length === 0 ? <Body muted>Adım ya da kardiyo kaydı yok.</Body> : null}
      {activityRows.map((row) => (
        <Card key={row.id} style={styles.inline}>
          <Text style={[styles.line, { flex: 1 }]}>{dayText(row.performedOn)}</Text>
          <Text style={styles.muted}>
            {row.steps != null ? `${amountText(row.steps)} adım` : '—'} · {row.cardioMinutes != null ? `${row.cardioMinutes} dk` : '—'}
          </Text>
        </Card>
      ))}
    </View>
  )
}

/* ---------- Ölçüler ---------- */

/** "Bel 78 cm · Kalça 96 cm": only the girths the student measured. */
function girthText(row: Measurement): string {
  const girths: [string, number | null][] = [
    ['Bel', row.waistCm],
    ['Göğüs', row.chestCm],
    ['Kalça', row.hipCm],
    ['Kol', row.armCm],
    ['Bacak', row.thighCm],
  ]
  return girths
    .filter((girth): girth is [string, number] => girth[1] != null)
    .map(([label, value]) => `${label} ${amountText(value)} cm`)
    .join(' · ')
}

function Figures({ member, token }: { member: Member; token: string }) {
  const consented = consentOf(member)
  const records = useStudentRecords(member.id, consented)
  const photos = useStudentPhotos(member.id, consented)
  const weighIns = useStudentMeasurements(member.id, consented)
  const removeWeighIn = useDeleteMeasurement(member.id)
  if (!consented) return <NoConsent />
  if (records.isLoading) return <Loading />
  const weighRows = [...(weighIns.data ?? [])].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))
  const rows = [...(records.data ?? [])].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))
  return (
    <View style={{ gap: space.lg }}>
      {records.isError ? <ErrorText>{records.error.message}</ErrorText> : null}
      {rows.length === 0 ? <Empty title="Ölçü kaydı yok" /> : <Trends records={rows} />}
      {rows.map((record) => (
        <RecordCard key={record.id} record={record} gender={member.gender} heightCm={member.heightCm} />
      ))}
      <Eyebrow>Tartı ve çevre ölçümleri</Eyebrow>
      {weighIns.isError ? <ErrorText>{weighIns.error.message}</ErrorText> : null}
      {removeWeighIn.isError ? <ErrorText>{removeWeighIn.error.message}</ErrorText> : null}
      {weighIns.data && weighRows.length === 0 ? <Body muted>Tartı kaydı yok.</Body> : null}
      {weighRows.map((row) => (
        <Card key={row.id} style={{ gap: space.xs }}>
          <View style={styles.inline}>
            <Text style={[styles.title, { flex: 1 }]}>{dayText(row.measuredOn)}</Text>
            <Text style={styles.title}>{amountText(row.weightKg)} kg</Text>
          </View>
          {girthText(row) ? <Text style={styles.muted}>{girthText(row)}</Text> : null}
          {row.note ? <Text style={styles.muted}>{row.note}</Text> : null}
          <TextLink label="Sil" onPress={() => confirmDelete('Tartı kaydını sil', `${dayText(row.measuredOn)} kaydı silinsin mi?`, () => removeWeighIn.mutate(row.id))} />
        </Card>
      ))}
      <Eyebrow>Fotoğraflar</Eyebrow>
      {photos.isLoading ? <Loading /> : null}
      {photos.isError ? <ErrorText>{photos.error.message}</ErrorText> : null}
      {photos.data && photos.data.length === 0 ? <Body muted>Fotoğraf yok.</Body> : null}
      {photos.data && photos.data.length > 0 ? (
        <PhotoGrid photos={photos.data} token={token} contentPath={(photoId) => `/api/admin/photos/${photoId}/content`} />
      ) : null}
    </View>
  )
}

/* ---------- Mesaj ---------- */

function Conversation({ memberId, token }: { memberId: string; token: string }) {
  const messages = useStudentMessages(memberId)
  const send = useSendCoachMessage(memberId)
  const sendPhoto = useSendPhotoMessage(`/api/admin/members/${memberId}/messages/attachments`, ['coach', 'member', memberId, 'messages'])
  const sendVoice = useSendVoiceMessage(`/api/admin/members/${memberId}/messages/attachments`, ['coach', 'member', memberId, 'messages'])
  const [draft, setDraft] = useState('')
  if (messages.isLoading) return <Loading />
  if (messages.isError) return <ErrorText>{messages.error.message}</ErrorText>
  return (
    <MessageThread
      messages={messages.data ?? []}
      me="COACH"
      token={token}
      attachmentPath={(messageId) => `/api/admin/messages/${messageId}/attachment`}
      onSend={(body, done) => send.mutate(body, { onSuccess: done })}
      sending={send.isPending}
      sendError={send.isError ? send.error.message : null}
      draft={draft}
      onDraft={setDraft}
      placeholder="Öğrencine yaz…"
      photo={{
        onSend: (image, caption, done) => sendPhoto.mutate({ image, caption }, { onSuccess: done }),
        sending: sendPhoto.isPending,
        error: sendPhoto.isError ? sendPhoto.error.message : null,
      }}
      voice={{
        onSend: (uri, seconds, done) => sendVoice.mutate({ uri, seconds }, { onSuccess: done }),
        sending: sendVoice.isPending,
        error: sendVoice.isError ? sendVoice.error.message : null,
      }}
    />
  )
}

/* ---------- Form ---------- */

function FormChecks({ memberId }: { memberId: string }) {
  const checks = useStudentFormChecks(memberId)
  if (checks.isLoading) return <Loading />
  if (checks.isError) return <ErrorText>{checks.error.message}</ErrorText>
  if ((checks.data ?? []).length === 0) return <Empty title="Gönderilmiş hareket videosu yok" />
  return (
    <View style={{ gap: space.md }}>
      {checks.data?.map((check) => (
        <FormCheckCard key={check.id} memberId={memberId} check={check} />
      ))}
    </View>
  )
}

function FormCheckCard({ memberId, check }: { memberId: string; check: NonNullable<ReturnType<typeof useStudentFormChecks>['data']>[number] }) {
  const reply = useReplyToFormCheck(memberId)
  const [text, setText] = useState(check.coachReply ?? '')
  return (
    <Card style={{ gap: space.sm }}>
      <Text style={styles.title}>{check.exerciseName}</Text>
      <Text style={styles.muted}>{dateTimeText(check.createdAt)}</Text>
      {check.video ? <TextLink label="Videoyu aç" onPress={() => void Linking.openURL(youtubeUrl(check.video!))} /> : null}
      {check.note ? <Body muted>Öğrencinin notu: {check.note}</Body> : null}
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Yanıtın"
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={4000}
        style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
      />
      {reply.isError ? <ErrorText>{reply.error.message}</ErrorText> : null}
      <Button
        label={check.coachReply ? 'Yanıtı güncelle' : 'Yanıtla'}
        variant="secondary"
        busy={reply.isPending}
        disabled={!text.trim() || text.trim() === (check.coachReply ?? '')}
        onPress={() => reply.mutate({ checkId: check.id, reply: text.trim() })}
      />
    </Card>
  )
}

/* ---------- Notlar ---------- */

function Notes({ memberId }: { memberId: string }) {
  const notes = useStudentNotes(memberId)
  const add = useAddNote(memberId)
  const remove = useDeleteNote(memberId)
  const [draft, setDraft] = useState('')
  return (
    <View style={{ gap: space.md }}>
      <Body muted>Notlar yalnızca sana görünür; öğrenci görmez.</Body>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder="Yeni not"
        placeholderTextColor={colors.textMuted}
        multiline
        maxLength={4000}
        style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
      />
      {add.isError ? <ErrorText>{add.error.message}</ErrorText> : null}
      <Button label="Notu ekle" busy={add.isPending} disabled={!draft.trim()} onPress={() => add.mutate(draft.trim(), { onSuccess: () => setDraft('') })} />
      {notes.isLoading ? <Loading /> : null}
      {notes.isError ? <ErrorText>{notes.error.message}</ErrorText> : null}
      {remove.isError ? <ErrorText>Silinemedi: {remove.error.message}</ErrorText> : null}
      {notes.data?.map((note) => (
        <Card key={note.id} style={{ gap: space.xs }}>
          <View style={styles.head}>
            <Text style={[styles.muted, { flex: 1 }]}>{dateTimeText(note.createdAt)}</Text>
            <TextLink label="Sil" onPress={() => confirmDelete('Notu sil', 'Bu not silinsin mi?', () => remove.mutate(note.id))} />
          </View>
          <Text style={styles.line}>{note.body}</Text>
        </Card>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  line: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 15,
  },
})
