import { StyleSheet, View } from 'react-native'

import { StudentLink } from '@/components/StudentLink'
import { Text } from '@/components/Text'
import { Empty, ErrorText, Eyebrow, Loading, Screen, Title } from '@/components/ui'
import { sortThreads } from '@/lib/coach'
import { useCoachUnread, useThreads } from '@/lib/coachQueries'
import { dateTimeText } from '@/lib/dates'
import { colors, space } from '@/lib/theme'

/** The coach's inbox (website: AdminMessagesPage): threads waiting for a reply first; a tap opens the conversation. */
export default function CoachInbox() {
  const threads = useThreads()
  const unread = useCoachUnread()
  const list = sortThreads(threads.data ?? [])
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Mesajlar</Eyebrow>
        <Title>Gelen kutusu</Title>
        {unread.data ? <Text style={styles.muted}>{unread.data.unread > 0 ? `${unread.data.unread} okunmamış mesaj` : 'Okunmamış mesaj yok'}</Text> : null}
      </View>
      {threads.isLoading ? <Loading /> : null}
      {threads.isError ? <ErrorText>{threads.error.message}</ErrorText> : null}
      {threads.data && list.length === 0 ? <Empty title="Henüz mesaj yok" /> : null}
      {list.map((thread) => (
        <StudentLink
          key={thread.memberId}
          memberId={thread.memberId}
          name={thread.fullName}
          section="mesaj"
          hint={`${thread.lastSender === 'COACH' ? 'Sen: ' : ''}${thread.lastMessagePreview ?? ''}${thread.lastMessageAt ? `\n${dateTimeText(thread.lastMessageAt)}` : ''}`}
          right={
            thread.unreadFromMember > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{thread.unreadFromMember > 9 ? '9+' : thread.unreadFromMember}</Text>
              </View>
            ) : thread.awaitingReply ? (
              <Text style={styles.waiting}>Yanıt bekliyor</Text>
            ) : null
          }
        />
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  muted: { color: colors.textSecondary, fontSize: 13 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.canvas, fontSize: 12, fontWeight: '900' },
  waiting: { color: colors.warning, fontSize: 11, fontWeight: '800' },
})
