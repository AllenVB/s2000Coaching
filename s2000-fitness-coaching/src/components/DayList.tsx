import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { daySummary } from '@/lib/plan'
import { colors, radius, space } from '@/lib/theme'
import type { PlanDay } from '@/types/training'

/** A plan's days as cards, in order; a tap opens the day (the demo plan's days open from the phone, not the API). */
export function DayList({ days }: { days: PlanDay[] }) {
  const ordered = [...days].sort((a, b) => a.dayOrder - b.dayOrder)
  return (
    <View style={{ gap: space.md }}>
      {ordered.map((day, index) => (
        <Pressable
          key={day.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/antrenman/[dayId]', params: { dayId: day.id } })}
          style={({ pressed }) => [styles.dayCard, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
        >
          <View style={styles.dayBadge}>
            <Text style={styles.dayBadgeText}>{index + 1}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.dayName}>{day.name}</Text>
            <Text style={styles.muted}>{daySummary(day)}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  dayCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  dayBadge: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  dayBadgeText: { color: colors.canvas, fontSize: 16, fontWeight: '900' },
  dayName: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  chevron: { color: colors.textMuted, fontSize: 26, fontWeight: '300' },
})
