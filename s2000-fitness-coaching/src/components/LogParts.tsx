import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Alert, Pressable, ScrollView, StyleSheet, View, type KeyboardTypeOptions } from 'react-native'

import { Text, TextInput } from '@/components/Text'
import { Chip } from '@/components/ui'
import { relativeDayText, shiftDay, todayIso } from '@/lib/dates'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/** A labelled row of choices that scrolls sideways: "Tarih: Bugün · Dün · …", "Gün: Push · Pull · Leg". */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.label}>{upper(label)}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {children}
      </ScrollView>
    </View>
  )
}

/**
 * The day an entry is for: today and the six days before it as chips (no date-picker package needed), plus the
 * chosen day when it is older (opened from the history's "Düzenle"). The future cannot be picked.
 */
export function DateChips({ value, onChange }: { value: string; onChange: (date: string) => void }) {
  const today = todayIso()
  const days = Array.from({ length: 7 }, (_unused, index) => shiftDay(today, -index))
  if (!days.includes(value)) days.push(value)
  return (
    <ChipRow label="Tarih">
      {days.map((day) => (
        <Chip key={day} label={chipLabel(day, today)} selected={day === value} onPress={() => onChange(day)} />
      ))}
    </ChipRow>
  )
}

function chipLabel(day: string, today: string): string {
  const text = relativeDayText(day, today)
  // "10 Aralık 2026" → "10 Aralık" for this year, to keep the chips short.
  return text.endsWith(today.slice(0, 4)) ? text.slice(0, -5) : text
}

/** One number box with its unit written inside it, the same size for kg and reps. */
export function NumberBox({
  value,
  onChange,
  unit,
  placeholder,
  label,
  decimal = false,
  width,
}: {
  value: string
  onChange: (value: string) => void
  unit: string
  placeholder?: string
  label: string
  decimal?: boolean
  width?: number
}) {
  const keyboardType: KeyboardTypeOptions = decimal ? 'decimal-pad' : 'number-pad'
  return (
    <View style={[styles.box, width ? { width } : { flex: 1 }]}>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        accessibilityLabel={label}
        style={styles.boxInput}
      />
      <Text style={styles.unit}>{unit}</Text>
    </View>
  )
}

/** A coloured line under a form: saved, queued, or a warning about a day that already has an entry. */
export function Notice({ tone, children }: { tone: 'success' | 'warning'; children: ReactNode }) {
  const color = tone === 'success' ? colors.success : colors.warning
  return (
    <Text accessibilityRole={tone === 'warning' ? 'alert' : undefined} style={[styles.notice, { color, borderColor: color }]}>
      {children}
    </Text>
  )
}

/** Asks before a delete; the API cannot bring an entry back. */
export function confirmDelete(title: string, message: string, onConfirm: () => void) {
  Alert.alert(title, message, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Evet, sil', style: 'destructive', onPress: onConfirm },
  ])
}

/** A full-width row that opens another screen: "Geçmiş verilerim ›", "Kendi programlarım ›". */
export function LinkRow({ label, hint, onPress, badge }: { label: string; hint?: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.85 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.linkLabel}>{label}</Text>
        {hint ? <Text style={styles.linkHint}>{hint}</Text> : null}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
        </View>
      ) : null}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  )
}

/** Shortcut for the entry and history screens (`/gir/antrenman`, `/gecmis/beslenme` …). */
export function openLog(view: 'gir' | 'gecmis', kind: LogKind, params: { gun?: string; tarih?: string } = {}) {
  router.push({ pathname: view === 'gir' ? '/gir/[tur]' : '/gecmis/[tur]', params: { tur: kind, ...params } })
}

export type LogKind = 'antrenman' | 'beslenme' | 'kardiyo'

export function isLogKind(value: string | undefined): value is LogKind {
  return value === 'antrenman' || value === 'beslenme' || value === 'kardiyo'
}

const styles = StyleSheet.create({
  label: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    paddingRight: space.sm,
  },
  boxInput: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 16, textAlign: 'center', paddingVertical: 8 },
  unit: { color: colors.textMuted, fontSize: 12 },
  notice: { fontSize: 13, lineHeight: 18, borderWidth: 1, borderRadius: radius.md, padding: space.md, overflow: 'hidden' },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  linkLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  linkHint: { color: colors.textSecondary, fontSize: 13 },
  chevron: { color: colors.textMuted, fontSize: 26, fontWeight: '300' },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
})
