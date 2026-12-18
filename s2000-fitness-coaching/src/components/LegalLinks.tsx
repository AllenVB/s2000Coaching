import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { LEGAL_PAGES } from '@/lib/legal'
import { colors, radius, space } from '@/lib/theme'

/** The privacy notice, the health-data consent text and the terms of use, each opening in the app. */
export function LegalLinks() {
  return (
    <View style={styles.list}>
      {LEGAL_PAGES.map((page, index) => (
        <Pressable
          key={page.slug}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/yasal/[slug]', params: { slug: page.slug } })}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.label}>{page.title}</Text>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 52 },
  divider: { borderTopColor: colors.border, borderTopWidth: 1 },
  label: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '600' },
  chevron: { color: colors.textMuted, fontSize: 24 },
})
