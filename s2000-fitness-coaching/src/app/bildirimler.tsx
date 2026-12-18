import { Redirect, router } from 'expo-router'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Button, Empty, ErrorText, Loading, Page, TextLink } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { dateTimeText } from '@/lib/dates'
import { appRouteOf } from '@/lib/inbox'
import { useClearNotifications, useDeleteNotification, useMarkNotificationsRead, useNotifications } from '@/lib/inboxQueries'
import { homeOf } from '@/lib/session'
import { colors, radius, space } from '@/lib/theme'

/** The member's notifications (the website's bell): opening the list marks it read; a tap opens where it points. */
export default function Notifications() {
  const { session } = useAuth()
  if (session === undefined) return null
  if (session?.role !== 'member') return <Redirect href={homeOf(session)} />
  return <NotificationList />
}

function NotificationList() {
  const notifications = useNotifications()
  const markRead = useMarkNotificationsRead()
  const remove = useDeleteNotification()
  const clear = useClearNotifications()
  const { mutate: markAllRead } = markRead

  useEffect(() => {
    markAllRead()
  }, [markAllRead])

  const entries = notifications.data ?? []
  return (
    <Page onRefresh={() => void notifications.refetch()} refreshing={notifications.isRefetching}>
      {notifications.isLoading ? <Loading /> : null}
      {notifications.isError ? <ErrorText>{notifications.error.message}</ErrorText> : null}
      {notifications.data && entries.length === 0 ? <Empty title="Bildirimin yok">Koçun bir şey gönderdiğinde ya da yanıtladığında burada görünür.</Empty> : null}
      {entries.map((entry) => (
        <Pressable
          key={entry.id}
          accessibilityRole="button"
          onPress={() => router.push(appRouteOf(entry.linkPath))}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
        >
          {entry.unread ? <View style={styles.dot} /> : null}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.title}>{entry.title}</Text>
            <Text style={styles.time}>{dateTimeText(entry.createdAt)}</Text>
          </View>
          <TextLink label="Sil" onPress={() => remove.mutate(entry.id)} />
        </Pressable>
      ))}
      {entries.length > 1 ? <Button label="Tümünü temizle" variant="ghost" busy={clear.isPending} onPress={() => clear.mutate()} /> : null}
    </Page>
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
    padding: space.lg,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  title: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  time: { color: colors.textMuted, fontSize: 12 },
})
