import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'

import { HealthGate } from '@/components/HealthConsentCard'
import { ChipRow, DateChips, Notice } from '@/components/LogParts'
import { PhotoField } from '@/components/PhotoPicker'
import { StoryConsent } from '@/components/StoryConsent'
import { DerivedBlock, PhotoGrid, RecordCard, Trends } from '@/components/RecordViews'
import { Body, Button, Card, Chip, Empty, ErrorText, Eyebrow, Field, Loading, Screen, Segmented, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { dayText, todayIso } from '@/lib/dates'
import type { PickedImage } from '@/lib/images'
import { useCreateMonthlyRecord, useMonthlyRecords, usePhotos, useUploadPhoto } from '@/lib/recordQueries'
import { emptyFigures, liveRecord, recordInput, type FigureValues } from '@/lib/records'
import { space } from '@/lib/theme'
import { PHOTO_POSES, type Member, type PhotoPose, type ProgressPhoto } from '@/types/member'
import { FIGURES, MAX_PER_MONTH, countInMonth, formatPeriod, type MonthlyRecord } from '@/types/monthlyRecord'

type Tab = 'aylik' | 'fotograflar'

/**
 * "Ölçümlerim": the body-figure tables (up to four a month), how each figure moved, and the progress photos. All of it
 * is health data, so without the explicit consent the consent card stands in its place (KVKK m. 6).
 */
export default function Measurements() {
  const session = useMemberSession()
  const [tab, setTab] = useState<Tab>('aylik')
  if (!session) return null
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Ölçümlerim</Eyebrow>
        <Title>Ölçüler ve gelişim</Title>
      </View>
      <HealthGate>
        <Segmented
          options={[
            { value: 'aylik', label: 'Aylık Ölçüler' },
            { value: 'fotograflar', label: 'Fotoğraflar' },
          ]}
          value={tab}
          onChange={setTab}
        />
        {tab === 'aylik' ? <MonthlyTab member={session.member} /> : <PhotosTab token={session.token} />}
      </HealthGate>
    </Screen>
  )
}

function MonthlyTab({ member }: { member: Member }) {
  const records = useMonthlyRecords()
  const [formVersion, setFormVersion] = useState(0)
  if (records.isLoading) return <Loading />
  if (records.isError) return <ErrorText>{records.error.message}</ErrorText>
  const rows = [...(records.data ?? [])].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))
  return (
    <View style={{ gap: space.lg }}>
      {/* A new form after each save, so the next table starts empty. */}
      <RecordForm key={formVersion} existing={rows} member={member} onSaved={() => setFormVersion((version) => version + 1)} />
      <Trends records={rows} />
      {rows.length === 0 ? <Empty title="Henüz kayıtlı bir ölçün yok">Yukarıdaki tabloyu doldurup kaydet.</Empty> : <Eyebrow muted>Kayıtlı ölçülerin</Eyebrow>}
      {rows.map((record) => (
        <RecordCard key={record.id} record={record} gender={member.gender} heightCm={member.heightCm} />
      ))}
    </View>
  )
}

function RecordForm({ existing, member, onSaved }: { existing: MonthlyRecord[]; member: Member; onSaved: () => void }) {
  const create = useCreateMonthlyRecord()
  const today = todayIso()
  const [date, setDate] = useState(today)
  const [values, setValues] = useState<FigureValues>(emptyFigures)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const period = date.slice(0, 7)

  const submit = () => {
    setError(null)
    setSaved(null)
    const result = recordInput(values, date, existing, today)
    if ('error' in result) {
      setError(result.error)
      return
    }
    // Saved tables are final for the member (only the coach corrects one), so it asks first, as the website does.
    Alert.alert('Ölçüleri kaydet', `${dayText(date)} ölçülerin kaydedilecek. Kaydedilen veriler değiştirilemez; düzeltme için koçuna yazman gerekir.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Kaydet',
        onPress: () =>
          create.mutate(result.input, {
            onSuccess: () => {
              setSaved(date)
              onSaved()
            },
          }),
      },
    ])
  }

  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Yeni ölçü girişi</Eyebrow>
      <DateChips value={date} onChange={setDate} />
      <Body muted>
        {formatPeriod(period)} ayında {countInMonth(existing, period)} / {MAX_PER_MONTH} kayıt var. Bir ayda en fazla {MAX_PER_MONTH} kayıt girilebilir.
      </Body>
      <View style={styles.grid}>
        {FIGURES.map((figure) => (
          <View key={figure.key} style={styles.cell}>
            <Field
              label={`${figure.label} (${figure.unit})`}
              value={values[figure.key]}
              onChangeText={(text) => setValues((current) => ({ ...current, [figure.key]: text }))}
              keyboardType="decimal-pad"
            />
          </View>
        ))}
      </View>
      <DerivedBlock record={liveRecord(values)} gender={member.gender} heightCm={member.heightCm} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {create.isError ? <ErrorText>Kaydedilemedi: {create.error.message}</ErrorText> : null}
      {saved ? <Notice tone="success">{dayText(saved)} ölçülerin kaydedildi.</Notice> : null}
      <Button label="Kaydet" onPress={submit} busy={create.isPending} />
    </Card>
  )
}

function PhotosTab({ token }: { token: string }) {
  const photos = usePhotos()
  if (photos.isLoading) return <Loading />
  if (photos.isError) return <ErrorText>{photos.error.message}</ErrorText>
  return (
    <View style={{ gap: space.lg }}>
      <StoryConsent />
      <PhotoUpload photos={photos.data ?? []} />
      {photos.data && photos.data.length > 0 ? (
        <PhotoGrid photos={photos.data} token={token} contentPath={(id) => `/api/member/photos/${id}/content`} />
      ) : (
        <Empty title="Henüz fotoğrafın yok" />
      )}
    </View>
  )
}

/**
 * A progress photo for one pose: the server keeps one per pose a month, so a pose already taken this month (for the
 * chosen date's month) is marked and not offered.
 */
function PhotoUpload({ photos }: { photos: ProgressPhoto[] }) {
  const upload = useUploadPhoto()
  const [takenOn, setTakenOn] = useState(todayIso)
  const month = takenOn.slice(0, 7)
  const taken = new Set(photos.filter((photo) => photo.takenOn.startsWith(month)).map((photo) => photo.pose))
  const [pose, setPose] = useState<PhotoPose | null>(null)
  const [image, setImage] = useState<PickedImage | null>(null)
  const [note, setNote] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const chosen = pose && !taken.has(pose) ? pose : null

  const submit = () => {
    if (!chosen || !image) return
    setDone(null)
    upload.mutate(
      { image, takenOn, pose: chosen, note },
      {
        onSuccess: () => {
          setDone(PHOTO_POSES.find((entry) => entry.value === chosen)?.label ?? 'Fotoğraf')
          setImage(null)
          setNote('')
          setPose(null)
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Yeni fotoğraf</Eyebrow>
      <Body muted>Her pozdan ayda bir fotoğraf. Aynı ışıkta, aynı açıdan çekilmiş fotoğraflar gelişimi en iyi gösterir.</Body>
      <DateChips value={takenOn} onChange={setTakenOn} />
      <ChipRow label="Poz">
        {PHOTO_POSES.map((entry) => (
          <Chip
            key={entry.value}
            label={taken.has(entry.value) ? `${entry.label} ✓` : entry.label}
            selected={entry.value === chosen}
            onPress={() => (taken.has(entry.value) ? undefined : setPose(entry.value))}
          />
        ))}
      </ChipRow>
      {taken.size === PHOTO_POSES.length ? <Body muted>Bu ayın bütün pozları yüklendi.</Body> : null}
      <PhotoField image={image} onChange={setImage} />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} maxLength={500} />
      {upload.isError ? <ErrorText>Yüklenemedi: {upload.error.message}</ErrorText> : null}
      {done ? <Notice tone="success">{done} fotoğrafın yüklendi.</Notice> : null}
      <Button label="Yükle" onPress={submit} busy={upload.isPending} disabled={!chosen || !image} />
    </Card>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '47%' },
})
