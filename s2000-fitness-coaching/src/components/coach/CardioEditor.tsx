import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { ChipRow, Notice } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, ErrorText, Field, TextLink } from '@/components/ui'
import { useSaveCardio } from '@/lib/planQueries'
import { colors, space } from '@/lib/theme'
import {
  ACTIVITY_SUGGESTIONS,
  DAY_SUGGESTIONS,
  INTENSITY_LABELS,
  MAX_CARDIO_SESSIONS,
  type CardioIntensity,
  type CardioPlan,
  type CardioSession,
} from '@/types/cardio'

interface SessionDraft extends Omit<CardioSession, 'durationMinutes'> {
  key: string
  minutes: string
}

let counter = 0
const freshKey = () => `yeni-${(counter += 1)}`

function draftsOf(plan: CardioPlan): SessionDraft[] {
  return plan.sessions.map((session, index) => ({
    ...session,
    key: session.id ?? `kayit-${index}`,
    minutes: session.durationMinutes == null ? '' : String(session.durationMinutes),
  }))
}

/**
 * The cardio plan editor (website: CardioPlanEditor): the week's sessions, each with its day, what it is, how long, how
 * hard, a target and a note; saved together. The website reorders by dragging; here new sessions go last.
 */
export function CardioEditor({ plan }: { plan: CardioPlan }) {
  const save = useSaveCardio()
  const [note, setNote] = useState(plan.note ?? '')
  const [sessions, setSessions] = useState<SessionDraft[]>(() => draftsOf(plan))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const update = (key: string, change: Partial<SessionDraft>) => {
    setSaved(false)
    setSessions((current) => current.map((session) => (session.key === key ? { ...session, ...change } : session)))
  }
  const add = () =>
    setSessions((current) =>
      current.length >= MAX_CARDIO_SESSIONS
        ? current
        : [...current, { key: freshKey(), id: null, dayLabel: null, activity: '', minutes: '30', intensity: 'ORTA', target: null, note: null }],
    )
  const submit = () => {
    setError(null)
    const missing = sessions.findIndex((session) => !session.activity.trim())
    if (missing >= 0) {
      setError(`${missing + 1}. seansın ne olduğunu yaz (örn. Yürüyüş).`)
      return
    }
    const minutes = sessions.map((session) => (session.minutes.trim() === '' ? null : Number(session.minutes.trim())))
    const bad = minutes.findIndex((value) => value !== null && !(Number.isInteger(value) && value >= 1 && value <= 600))
    if (bad >= 0) {
      setError(`${bad + 1}. seansın süresi 1 ile 600 dakika arasında olmalı.`)
      return
    }
    save.mutate(
      {
        planId: plan.id,
        name: plan.name,
        note: note.trim() || null,
        sessions: sessions.map((session, index) => ({
          id: session.id,
          dayLabel: session.dayLabel?.trim() || null,
          activity: session.activity.trim(),
          durationMinutes: minutes[index],
          intensity: session.intensity,
          target: session.target?.trim() || null,
          note: session.note?.trim() || null,
        })),
      },
      { onSuccess: () => setSaved(true), onError: (failure) => setError(failure.message) },
    )
  }
  const total = sessions.reduce((sum, session) => sum + (Number(session.minutes) || 0), 0)
  return (
    <View style={{ gap: space.md }}>
      <Field label="Plan notu" value={note} onChangeText={setNote} placeholder="Örn. Ağırlıktan sonra ya da ayrı bir saatte" multiline maxLength={2000} />
      <Body muted>{`${sessions.length} seans · haftada ${total} dk`}</Body>
      {sessions.map((session, index) => (
        <Card key={session.key} style={{ gap: space.sm }}>
          <View style={styles.head}>
            <Text style={[styles.title, { flex: 1 }]}>{`${index + 1}. seans`}</Text>
            <TextLink label="Kaldır" onPress={() => setSessions((current) => current.filter((entry) => entry.key !== session.key))} />
          </View>
          <Field label="Gün" value={session.dayLabel ?? ''} onChangeText={(dayLabel) => update(session.key, { dayLabel })} placeholder="Gün" maxLength={40} />
          <ChipRow label="Gün önerileri">
            {DAY_SUGGESTIONS.map((day) => (
              <Chip key={day} label={day} selected={session.dayLabel === day} onPress={() => update(session.key, { dayLabel: day })} />
            ))}
          </ChipRow>
          <Field label="Ne?" value={session.activity} onChangeText={(activity) => update(session.key, { activity })} placeholder="Ne? (örn. Yürüyüş)" maxLength={80} />
          <ChipRow label="Etkinlik önerileri">
            {ACTIVITY_SUGGESTIONS.map((activity) => (
              <Chip key={activity} label={activity} selected={session.activity === activity} onPress={() => update(session.key, { activity })} />
            ))}
          </ChipRow>
          <Field label="Süre (dk)" value={session.minutes} onChangeText={(minutes) => update(session.key, { minutes })} keyboardType="number-pad" placeholder="dk" />
          <ChipRow label="Yoğunluk">
            {(Object.keys(INTENSITY_LABELS) as CardioIntensity[]).map((intensity) => (
              <Chip
                key={intensity}
                label={INTENSITY_LABELS[intensity]}
                selected={session.intensity === intensity}
                onPress={() => update(session.key, { intensity: session.intensity === intensity ? null : intensity })}
              />
            ))}
          </ChipRow>
          <Field label="Hedef" value={session.target ?? ''} onChangeText={(target) => update(session.key, { target })} placeholder="Hedef (örn. nabız 120-140)" maxLength={120} />
          <Field label="Not" value={session.note ?? ''} onChangeText={(text) => update(session.key, { note: text })} placeholder="Not" maxLength={500} />
        </Card>
      ))}
      {sessions.length < MAX_CARDIO_SESSIONS ? <Button label="+ Seans ekle" variant="secondary" onPress={add} /> : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {saved && !save.isPending ? <Notice tone="success">Kaydedildi</Notice> : null}
      <Button label="Planı kaydet" busy={save.isPending} onPress={submit} />
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
})
