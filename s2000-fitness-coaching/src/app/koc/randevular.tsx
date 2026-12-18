import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'

import { ChipRow, Notice } from '@/components/LogParts'
import { Text, TextInput } from '@/components/Text'
import { Body, Button, Card, Chip, Empty, ErrorText, Eyebrow, Field, Loading, Screen, TextLink, Title } from '@/components/ui'
import { slotStarts } from '@/lib/coach'
import { useCoachSlots, useOpenSlots, useRemoveSlot, useSetMeetingLink, type CoachSlot } from '@/lib/coachQueries'
import { relativeDayText, shiftDay, todayIso } from '@/lib/dates'
import { byDay, slotTime } from '@/lib/inbox'
import { colors, radius, space } from '@/lib/theme'

const DURATIONS = [15, 20, 30, 45, 60]

/**
 * "Randevular" (website: AdminAppointmentsPage): the coach opens call times for a day, students take them in their
 * app or on the site, and the coach adds the meeting link to a taken one. An open time can be removed.
 */
export default function CoachAppointments() {
  const slots = useCoachSlots()
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Randevular</Eyebrow>
        <Title>Görüşme saatleri</Title>
      </View>
      <OpenForm />
      {slots.isLoading ? <Loading /> : null}
      {slots.isError ? <ErrorText>{slots.error.message}</ErrorText> : null}
      {slots.data && slots.data.length === 0 ? <Empty title="Açık ya da alınmış saat yok" /> : null}
      {byDay([...(slots.data ?? [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt))).map((group) => (
        <View key={group.day} style={{ gap: space.sm }}>
          <Eyebrow muted>{group.day}</Eyebrow>
          {group.slots.map((slot) => (
            <SlotCard key={slot.id} slot={slot} />
          ))}
        </View>
      ))}
    </Screen>
  )
}

function OpenForm() {
  const open = useOpenSlots()
  const today = todayIso()
  const [date, setDate] = useState(today)
  const [from, setFrom] = useState('10:00')
  const [to, setTo] = useState('12:00')
  const [duration, setDuration] = useState(30)
  const [error, setError] = useState<string | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const starts = slotStarts(date, from, to, duration)
  const days = Array.from({ length: 14 }, (_unused, index) => shiftDay(today, index))

  const submit = () => {
    setOpened(null)
    if (starts.length === 0) {
      setError('Başlangıç ve bitişi SS:DD olarak yaz; aralık en az bir görüşme sürmeli.')
      return
    }
    setError(null)
    open.mutate({ startsAt: starts, durationMinutes: duration }, { onSuccess: () => setOpened(starts.length) })
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.title}>Saat aç</Text>
      <ChipRow label="Gün">
        {days.map((day) => (
          <Chip key={day} label={relativeDayText(day, today).replace(/ \d{4}$/, '')} selected={day === date} onPress={() => setDate(day)} />
        ))}
      </ChipRow>
      <View style={{ flexDirection: 'row', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Field label="Başlangıç" value={from} onChangeText={setFrom} placeholder="10:00" keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Bitiş" value={to} onChangeText={setTo} placeholder="12:00" keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      <ChipRow label="Süre">
        {DURATIONS.map((minutes) => (
          <Chip key={minutes} label={`${minutes} dk`} selected={minutes === duration} onPress={() => setDuration(minutes)} />
        ))}
      </ChipRow>
      <Body muted>{starts.length > 0 ? `${starts.length} görüşme açılacak: ${starts.map(slotTime).join(', ')}` : 'Bu aralıkta görüşme açılmaz.'}</Body>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {open.isError ? <ErrorText>{open.error.message}</ErrorText> : null}
      {opened ? <Notice tone="success">{opened} saat açıldı.</Notice> : null}
      <Button label="Saatleri aç" onPress={submit} busy={open.isPending} />
    </Card>
  )
}

function SlotCard({ slot }: { slot: CoachSlot }) {
  const setLink = useSetMeetingLink()
  const remove = useRemoveSlot()
  const [link, setLinkText] = useState(slot.meetingLink ?? '')
  const taken = slot.memberId !== null
  return (
    <Card style={[{ gap: space.sm }, taken && { borderColor: 'rgba(255, 107, 44, 0.4)' }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { flex: 1 }]}>
          {slotTime(slot.startsAt)} · {slot.durationMinutes} dk
        </Text>
        <Text style={[styles.state, { color: taken ? colors.primary : colors.textSecondary }]}>{taken ? slot.memberName ?? 'Alındı' : 'Boş'}</Text>
      </View>
      {taken ? (
        <>
          <TextInput
            value={link}
            onChangeText={setLinkText}
            placeholder="Görüşme bağlantısı (https://…) ya da not"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={styles.input}
          />
          {setLink.isError ? <ErrorText>{setLink.error.message}</ErrorText> : null}
          {link.trim() !== (slot.meetingLink ?? '') ? (
            <Button label="Bağlantıyı kaydet" variant="secondary" busy={setLink.isPending} onPress={() => setLink.mutate({ id: slot.id, meetingLink: link.trim() })} />
          ) : null}
        </>
      ) : null}
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <TextLink
        label={taken ? 'Randevuyu kaldır' : 'Saati kaldır'}
        onPress={() =>
          Alert.alert(taken ? 'Randevuyu kaldır' : 'Saati kaldır', taken ? `${slot.memberName ?? 'Öğrenci'} bu saati almış; kaldırılırsa randevusu düşer.` : 'Bu boş saat kaldırılsın mı?', [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Kaldır', style: 'destructive', onPress: () => remove.mutate(slot.id) },
          ])
        }
      />
    </Card>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  state: { fontSize: 13, fontWeight: '700' },
  input: {
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    color: colors.textPrimary,
    paddingHorizontal: space.md,
    fontSize: 15,
  },
})
