import type { Tabs } from 'expo-router/tabs'
import type { ComponentProps, ComponentType } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { IconProps } from '@/components/icons'
import { Text } from '@/components/Text'
import { colors } from '@/lib/theme'

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

export interface TabItem {
  /** The route's file name in the area: "index", "planlar"… */
  name: string
  label: string
  icon: ComponentType<IconProps>
  /** Ana Menü: a raised round button in the middle of the bar, as on the website. */
  center?: boolean
  badge?: number
}

/**
 * The website's phone tab bar (PortalTabBar): a rounded capsule above the bottom edge, an icon over each label, the
 * current section in a soft bubble and the brand colour. Only the listed routes are shown; the area's other screens
 * (Programlarım, Hesapla…) are opened from inside it.
 */
export function TabBar({ state, navigateToTab, items }: TabBarProps & { items: TabItem[] }) {
  const insets = useSafeAreaInsets()
  const current = state.routes[state.index]?.name
  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.capsule}>
        {items.map((item) => {
          const active = item.name === current
          const go = () => {
            const route = state.routes.find((entry) => entry.name === item.name)
            if (route && !active) navigateToTab(route.key)
          }
          const Icon = item.icon
          const tint = active ? colors.primary : colors.textMuted
          if (item.center) {
            return (
              <Pressable key={item.name} onPress={go} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={item.label} style={styles.centerItem}>
                <View style={[styles.centerButton, { backgroundColor: active ? colors.primary : 'rgba(255, 107, 44, 0.85)' }]}>
                  <Icon color={colors.canvas} size={24} />
                </View>
                <Text numberOfLines={1} style={[styles.label, { color: tint }]}>
                  {item.label}
                </Text>
              </Pressable>
            )
          }
          return (
            <Pressable
              key={item.name}
              onPress={go}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.badge ? `${item.label}, ${item.badge} okunmamış` : item.label}
              style={[styles.item, active && styles.bubble]}
            >
              <View>
                <Icon color={tint} />
                {item.badge ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.badge > 99 ? '99+' : item.badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.label, { color: tint }]}>
                {item.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.canvas, paddingHorizontal: 12, paddingTop: 6 },
  // .glass: the near-solid fallback (no blur behind a native view), with the light top edge and the drop shadow.
  capsule: {
    flexDirection: 'row',
    borderRadius: 28,
    padding: 6,
    backgroundColor: 'rgba(27, 22, 21, 0.97)',
    borderWidth: 1,
    borderColor: 'rgba(255, 237, 226, 0.1)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.07), 0px 12px 32px -12px rgba(0, 0, 0, 0.7)',
  },
  item: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 22, paddingHorizontal: 4 },
  // .glass-bubble
  bubble: {
    backgroundColor: 'rgba(255, 245, 238, 0.11)',
    boxShadow: 'inset 0px 1px 0px rgba(255, 255, 255, 0.14), inset 0px -1px 0px rgba(0, 0, 0, 0.18), 0px 4px 14px -6px rgba(0, 0, 0, 0.6)',
  },
  centerItem: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'flex-end', gap: 2, paddingHorizontal: 4 },
  centerButton: {
    marginTop: -28,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.45)',
  },
  label: { fontSize: 12, fontWeight: '600', letterSpacing: -0.3 },
  badge: {
    position: 'absolute',
    right: -10,
    top: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '700' },
})
