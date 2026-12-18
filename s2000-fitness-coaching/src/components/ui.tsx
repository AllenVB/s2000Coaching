import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/** A page: dark canvas, safe from the notch, scrolling when it is long. */
export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const content = <View style={[padded && styles.padded, styles.gap]}>{children}</View>
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  )
}

/**
 * A page under a stack header (the header already keeps it clear of the notch): it scrolls, and on iOS it moves up
 * out of the keyboard's way so the box being typed in stays visible. Pull down to refresh when `onRefresh` is given.
 */
export function Page({ children, onRefresh, refreshing = false }: { children: ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.padded, styles.gap, styles.scroll]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={onRefresh ? <RefreshControl tintColor={colors.primary} refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
    >
      {children}
    </ScrollView>
  )
}

/** Small spaced capitals in the brand colour: "ANTRENMAN PROGRAMI". */
export function Eyebrow({ children, muted = false }: { children: string; muted?: boolean }) {
  return <Text style={[styles.eyebrow, muted && { color: colors.textMuted }]}>{upper(children)}</Text>
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>
}

export function Body({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && { color: colors.textSecondary }]}>{children}</Text>
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  busy = false,
  disabled = false,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'ghost'
  busy?: boolean
  disabled?: boolean
}) {
  const inactive = busy || disabled
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
        inactive && { opacity: 0.55 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'primary' ? colors.canvas : colors.textPrimary} />
      ) : (
        <Text style={[styles.buttonLabel, variant === 'primary' ? { color: colors.canvas } : { color: colors.textPrimary }]}>{upper(label)}</Text>
      )}
    </Pressable>
  )
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary}
        accessibilityLabel={label}
        {...props}
        style={[styles.input, error ? { borderColor: colors.error } : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

/** Two or three choices side by side, one selected: "Öğrenci | Koç", "Antrenman | Beslenme | Kardiyo". */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (next: T) => void }) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text style={[styles.segmentLabel, selected && { color: colors.textPrimary }]}>{option.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" style={styles.errorBox}>
      {children}
    </Text>
  )
}

export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} />
    </View>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'flex-start', gap: space.sm }}>
      <Text style={[styles.body, { fontWeight: '700' }]}>{title}</Text>
      {children ? <Body muted>{children}</Body> : null}
    </Card>
  )
}

export function Pill({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'primary' | 'success' }) {
  const color = tone === 'primary' ? colors.primary : tone === 'success' ? colors.success : colors.textSecondary
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </View>
  )
}

/** A label and its value on one line, in a card. */
export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  )
}

/**
 * A tick box with its text. Each consent gets its own (KVKK, decision 2026/347): never one box for the privacy notice
 * and a consent together.
 */
export function Checkbox({ checked, onChange, children, error }: { checked: boolean; onChange: (next: boolean) => void; children: ReactNode; error?: string | null }) {
  return (
    <View style={{ gap: space.xs }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.checkRow}
      >
        <View style={[styles.checkBox, checked && styles.checkBoxOn, error ? { borderColor: colors.error } : null]}>
          {checked ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  )
}

/** A small choice that can be on or off: muscle-group filters, the gender at sign-up. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipOn]}
    >
      <Text style={[styles.chipLabel, selected && { color: colors.canvas }]}>{label}</Text>
    </Pressable>
  )
}

/** Text that reads as a link and opens something in the app. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Text accessibilityRole="link" onPress={onPress} style={styles.link}>
      {label}
    </Text>
  )
}

const styles = StyleSheet.create({
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, minHeight: 44 },
  checkBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  checkBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: colors.canvas, fontSize: 15, fontWeight: '900' },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  link: { color: colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  rowLabel: { color: colors.textSecondary, fontSize: 14 },
  rowValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  screen: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingBottom: space.xxl },
  padded: { paddingHorizontal: space.lg, paddingTop: space.lg },
  gap: { gap: space.lg },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  title: { color: colors.textPrimary, fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  body: { color: colors.textPrimary, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: space.lg },
  button: { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  buttonPrimary: { backgroundColor: colors.primary },
  buttonSecondary: { borderWidth: 1, borderColor: colors.borderStrong },
  buttonGhost: { minHeight: 40 },
  buttonLabel: { fontSize: 14, fontWeight: '800', letterSpacing: 1 },
  fieldLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.textPrimary,
    paddingHorizontal: space.lg,
    fontSize: 16,
  },
  error: { color: colors.error, fontSize: 13 },
  errorBox: {
    color: colors.error,
    fontSize: 14,
    backgroundColor: 'rgba(255, 90, 90, 0.1)',
    borderColor: 'rgba(255, 90, 90, 0.4)',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    overflow: 'hidden',
  },
  segmented: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border },
  segment: { flex: 1, minHeight: 42, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentSelected: { backgroundColor: colors.surfaceHigh },
  segmentLabel: { color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  loading: { paddingVertical: space.xxl, alignItems: 'center' },
  pill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillLabel: { fontSize: 12, fontWeight: '700' },
})
