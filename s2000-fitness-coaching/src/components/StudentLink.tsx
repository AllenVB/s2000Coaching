import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { colors, radius, space } from '@/lib/theme'

/** A row on the coach's screens that opens a student's file, optionally on one section ("mesaj", "form" …). */
export function StudentLink({
  memberId,
  name,
  hint,
  section,
  right,
}: {
  memberId: string
  name: string
  hint?: string
  section?: string
  right?: ReactNode
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} dosyasını aç`}
      onPress={() => router.push({ pathname: '/ogrenci/[id]', params: section ? { id: memberId, bolum: section } : { id: memberId } })}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{name.trim().charAt(0).toLocaleUpperCase('tr-TR')}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {hint ? (
          <Text style={styles.hint} numberOfLines={2}>
            {hint}
          </Text>
        ) : null}
      </View>
      {right}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceHigh, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontSize: 16, fontWeight: '900' },
  name: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  hint: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  chevron: { color: colors.textMuted, fontSize: 24, fontWeight: '300' },
})
