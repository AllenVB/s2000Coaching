import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import { ChipRow, confirmDelete, Notice } from '@/components/LogParts'
import { PhotoField } from '@/components/PhotoPicker'
import { Text } from '@/components/Text'
import { Body, Button, Card, Checkbox, Chip, ErrorText, Eyebrow, Field, Loading, TextLink } from '@/components/ui'
import { useApi, useAuth } from '@/lib/auth'
import { API_BASE_URL } from '@/lib/client'
import { amountText, dayText, shiftDay } from '@/lib/dates'
import { imagePart, type PickedImage } from '@/lib/images'
import { colors, radius, space } from '@/lib/theme'
import { macrosOf, percentTotal, recentWeeks, weekValues, type WeekForm } from '@/lib/weekly'
import type { WeeklyNutrition } from '@/types/weeklyNutrition'

/**
 * "Haftalık Özet ve Fotoğraf" (website: WeeklyNutritionAlbum): a week's total calories, its split, and one photo. The
 * member fills it in (also for a week that was missed); the coach reads it and can delete one. Health data, behind
 * the consent like the rest of the food log. `memberId` set: the coach's view of that student.
 */
function useWeekly(memberId?: string) {
  const request = useApi()
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const key = memberId ? ['coach', 'member', memberId, 'weekly-nutrition'] : ['member', 'weekly-nutrition']
  const base = memberId ? '/api/admin/weekly-nutrition' : '/api/member/weekly-nutrition'
  const list = useQuery({
    queryKey: key,
    queryFn: async () => (await request<WeeklyNutrition[]>(memberId ? `/api/admin/members/${memberId}/weekly-nutrition` : base)) ?? [],
    enabled: session?.role === (memberId ? 'coach' : 'member'),
  })
  const save = useMutation({
    mutationFn: ({ weekStart, values, photo, removePhoto }: { weekStart: string; values: ReturnType<typeof valuesOf>; photo: PickedImage | null; removePhoto: boolean }) => {
      const body = new FormData()
      body.append('weekStart', weekStart)
      body.append('calories', String(values.calories))
      body.append('carbsPercent', String(values.carbsPercent))
      body.append('fatPercent', String(values.fatPercent))
      body.append('proteinPercent', String(values.proteinPercent))
      if (photo) body.append('photo', imagePart(photo, 'haftalik') as unknown as Blob)
      if (removePhoto) body.append('removePhoto', 'true')
      return request<WeeklyNutrition>('/api/member/weekly-nutrition', { method: 'PUT', body })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  })
  const remove = useMutation({
    mutationFn: (id: string) => request<void>(`${base}/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  })
  // The version in the address keeps a replaced photo from showing from the cache.
  const photoUri = (entry: WeeklyNutrition) => `${API_BASE_URL}${base}/${entry.id}/photo?v=${encodeURIComponent(entry.updatedAt)}`
  return { list, save, remove, photoUri, token: session?.token ?? '' }
}

function valuesOf(form: WeekForm) {
  const checked = weekValues(form)
  if ('error' in checked) throw new Error(checked.error)
  return checked.values
}

function weekText(weekStart: string) {
  return `${dayText(weekStart)} – ${dayText(shiftDay(weekStart, 6))}`
}

/** The member's album: the form, then the saved weeks. */
export function WeeklyNutritionAlbum({ memberId }: { memberId?: string }) {
  const weekly = useWeekly(memberId)
  const [editing, setEditing] = useState<string | null>(null)
  const entries = [...(weekly.list.data ?? [])].sort((a, b) => b.weekStart.localeCompare(a.weekStart))
  return (
    <View style={{ gap: space.lg }}>
      {memberId ? null : <WeekEntry key={editing ?? 'new'} entries={entries} initialWeek={editing} weekly={weekly} />}
      {weekly.list.isLoading ? <Loading /> : null}
      {weekly.list.isError ? <ErrorText>Haftalık beslenme yüklenemedi: {weekly.list.error.message}</ErrorText> : null}
      {weekly.list.data && entries.length === 0 ? <Body muted>Henüz haftalık kayıt yok.</Body> : null}
      {weekly.remove.isError ? <ErrorText>Silinemedi: {weekly.remove.error.message}</ErrorText> : null}
      {entries.map((entry) => (
        <WeekCard key={entry.id} entry={entry} weekly={weekly} onEdit={memberId ? undefined : () => setEditing(entry.weekStart)} />
      ))}
    </View>
  )
}

function WeekEntry({ entries, initialWeek, weekly }: { entries: WeeklyNutrition[]; initialWeek: string | null; weekly: ReturnType<typeof useWeekly> }) {
  const recent = recentWeeks(8)
  const byWeek = new Map(entries.map((entry) => [entry.weekStart, entry]))
  const formOf = (week: string): WeekForm => {
    const saved = byWeek.get(week)
    return saved
      ? { calories: String(saved.calories), carbs: String(saved.carbsPercent), fat: String(saved.fatPercent), protein: String(saved.proteinPercent) }
      : { calories: '', carbs: '', fat: '', protein: '' }
  }
  const [weekStart, setWeekStart] = useState(initialWeek ?? recent[0])
  const [form, setForm] = useState<WeekForm>(() => formOf(initialWeek ?? recent[0]))
  const [photo, setPhoto] = useState<PickedImage | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const weeks = recent.includes(weekStart) ? recent : [weekStart, ...recent]
  const existing = byWeek.get(weekStart)
  const set = (patch: Partial<WeekForm>) => setForm((current) => ({ ...current, ...patch }))
  const total = percentTotal(form)
  const checked = weekValues(form)
  const preview = 'values' in checked ? checked.values : null

  const choose = (week: string) => {
    setWeekStart(week)
    setForm(formOf(week))
    setPhoto(null)
    setRemovePhoto(false)
    setError(null)
    setSaved(null)
  }

  const submit = () => {
    setSaved(null)
    if ('error' in checked) {
      setError(checked.error)
      return
    }
    setError(null)
    weekly.save.mutate(
      { weekStart, values: checked.values, photo, removePhoto },
      {
        onSuccess: () => {
          setPhoto(null)
          setRemovePhoto(false)
          setSaved(weekStart)
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Haftalık özet ve fotoğraf</Eyebrow>
      <Body muted>Haftanın toplam kalorisi, yüzdeleri ve tek fotoğrafı. Kaçırdığın bir haftayı da girebilirsin.</Body>
      <ChipRow label="Hafta (Pazartesi)">
        {weeks.map((week) => (
          <Chip key={week} label={`${dayText(week).replace(/ \d{4}$/, '')}${byWeek.has(week) ? ' ✓' : ''}`} selected={week === weekStart} onPress={() => choose(week)} />
        ))}
      </ChipRow>
      <Text style={styles.muted}>{weekText(weekStart)}</Text>
      <Field label="Haftalık toplam kalori (kcal)" keyboardType="number-pad" value={form.calories} onChangeText={(calories) => set({ calories })} />
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Field label="Karb. %" keyboardType="number-pad" value={form.carbs} onChangeText={(carbs) => set({ carbs })} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Yağ %" keyboardType="number-pad" value={form.fat} onChangeText={(fat) => set({ fat })} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Protein %" keyboardType="number-pad" value={form.protein} onChangeText={(protein) => set({ protein })} />
        </View>
      </View>
      <Text style={[styles.muted, { color: total === 100 ? colors.success : total > 100 ? colors.error : colors.textSecondary }]}>
        {total === 100 ? 'Toplam %100' : total > 100 ? `Toplam %${total} — ${total - 100} puan fazla` : `Toplam %${total} — ${100 - total} puan eksik`}
      </Text>
      {preview ? <MacroRows values={preview} /> : null}
      {existing?.hasPhoto && !photo ? (
        <Checkbox checked={removePhoto} onChange={setRemovePhoto}>
          <Body>Kayıtlı fotoğrafı kaldır</Body>
        </Checkbox>
      ) : null}
      <PhotoField image={photo} onChange={(next) => {
        setPhoto(next)
        if (next) setRemovePhoto(false)
      }} label={existing?.hasPhoto ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle (isteğe bağlı)'} />
      {error ? <ErrorText>{error}</ErrorText> : null}
      {weekly.save.isError ? <ErrorText>Kaydedilemedi: {weekly.save.error.message}</ErrorText> : null}
      {saved === weekStart ? <Notice tone="success">{weekText(weekStart)} haftası kaydedildi.</Notice> : null}
      <Button label={existing ? 'Haftayı güncelle' : 'Haftayı kaydet'} onPress={submit} busy={weekly.save.isPending} />
    </Card>
  )
}

function MacroRows({ values }: { values: { calories: number; carbsPercent: number; fatPercent: number; proteinPercent: number } }) {
  const week = macrosOf(values.calories, values.carbsPercent, values.fatPercent, values.proteinPercent)
  const day = macrosOf(values.calories, values.carbsPercent, values.fatPercent, values.proteinPercent, 7)
  const rows = [
    { label: 'Karbonhidrat', percent: values.carbsPercent, week: week.carbsG, day: day.carbsG },
    { label: 'Yağ', percent: values.fatPercent, week: week.fatG, day: day.fatG },
    { label: 'Protein', percent: values.proteinPercent, week: week.proteinG, day: day.proteinG },
  ]
  return (
    <View style={styles.table}>
      <View style={styles.tableRow}>
        <Text style={[styles.head, { flex: 2 }]}>Makro</Text>
        <Text style={styles.head}>%</Text>
        <Text style={styles.head}>Hafta (g)</Text>
        <Text style={styles.head}>Gün (g)</Text>
      </View>
      {rows.map((row) => (
        <View key={row.label} style={styles.tableRow}>
          <Text style={[styles.cell, { flex: 2 }]}>{row.label}</Text>
          <Text style={styles.cell}>%{row.percent}</Text>
          <Text style={styles.cell}>{amountText(row.week)}</Text>
          <Text style={styles.cell}>{amountText(row.day)}</Text>
        </View>
      ))}
      <View style={styles.tableRow}>
        <Text style={[styles.cell, { flex: 2, fontWeight: '800' }]}>Kalori</Text>
        <Text style={styles.cell} />
        <Text style={[styles.cell, { fontWeight: '800' }]}>{amountText(week.calories)}</Text>
        <Text style={[styles.cell, { fontWeight: '800' }]}>{amountText(day.calories)}</Text>
      </View>
    </View>
  )
}

function WeekCard({ entry, weekly, onEdit }: { entry: WeeklyNutrition; weekly: ReturnType<typeof useWeekly>; onEdit?: () => void }) {
  const [failed, setFailed] = useState(false)
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.cardHead}>
        <Text style={[styles.title, { flex: 1 }]}>{weekText(entry.weekStart)}</Text>
        {onEdit ? <TextLink label="Düzenle" onPress={onEdit} /> : null}
        <TextLink
          label="Sil"
          onPress={() => confirmDelete('Haftayı sil', `${weekText(entry.weekStart)} haftasının kaydı ve fotoğrafı silinsin mi?`, () => weekly.remove.mutate(entry.id))}
        />
      </View>
      {entry.hasPhoto ? (
        failed ? (
          <Text style={styles.muted}>Fotoğraf yüklenemedi.</Text>
        ) : (
          <Image
            source={{ uri: weekly.photoUri(entry), headers: { Authorization: `Bearer ${weekly.token}` } }}
            onError={() => setFailed(true)}
            resizeMode="cover"
            accessibilityLabel={`${weekText(entry.weekStart)} haftasının fotoğrafı`}
            style={styles.photo}
          />
        )
      ) : null}
      <MacroRows values={entry} />
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.surfaceHigh },
  table: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', paddingHorizontal: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  head: { flex: 1, color: colors.textMuted, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  cell: { flex: 1, color: colors.textPrimary, fontSize: 13, textAlign: 'right' },
})
