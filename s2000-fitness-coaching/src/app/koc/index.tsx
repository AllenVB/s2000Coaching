import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { LinkRow } from '@/components/LogParts'
import { StudentLink } from '@/components/StudentLink'
import { Text } from '@/components/Text'
import { Body, Card, ErrorText, Eyebrow, Loading, Screen, Title } from '@/components/ui'
import { useCoachSession } from '@/lib/auth'
import { useAttention, useDashboard } from '@/lib/coachQueries'
import { firstName } from '@/lib/session'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'

/** Reasons whose code points at a section of the student's file open it there. */
const SECTION_OF: Record<string, string> = {
  MESSAGE: 'mesaj',
  NO_WORKOUT: 'antrenman',
  NO_MEASUREMENT: 'olculer',
  NO_INTAKE: 'gunluk',
}

/**
 * "Panel" (website: AdminDashboardPage): the numbers, who needs attention today and why, whose message waits for a
 * reply, who has not checked in lately, and who is waiting for approval. Orders and payments stay on the website.
 */
export default function CoachPanel() {
  const session = useCoachSession()
  const dashboard = useDashboard()
  const attention = useAttention()
  if (!session) return null
  const data = dashboard.data

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Panel</Eyebrow>
        <Title>Merhaba {firstName(session.coach.fullName)}</Title>
      </View>
      {dashboard.isLoading ? <Loading /> : null}
      {dashboard.isError ? <ErrorText>{dashboard.error.message}</ErrorText> : null}
      {data ? (
        <View style={styles.figures}>
          <Figure label="Öğrenci" value={data.totalMembers} />
          <Figure label="Aktif" value={data.activeMembers} />
          <Figure label="Yanıt bekleyen" value={data.awaitingReply.length} />
        </View>
      ) : null}
      <LinkRow label="Randevular" hint="Bugünkü ve yaklaşan görüşmeler, uygun saatlerin" onPress={() => router.push('/koc/randevular')} />

      {attention.data && attention.data.items.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Eyebrow>Bugün ilgilen</Eyebrow>
          {attention.data.items.slice(0, 15).map((item) => {
            const top = [...item.reasons].sort((a, b) => b.severity - a.severity)[0]
            return (
              <StudentLink
                key={item.memberId}
                memberId={item.memberId}
                name={item.fullName}
                hint={item.reasons.map((reason) => reason.label).join(' · ')}
                section={top ? SECTION_OF[top.code] : undefined}
              />
            )
          })}
        </View>
      ) : null}
      {attention.isError ? <ErrorText>{attention.error.message}</ErrorText> : null}

      {data && data.awaitingReply.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Eyebrow>Yanıt bekleyen mesajlar</Eyebrow>
          {data.awaitingReply.map((member) => (
            <StudentLink key={member.id} memberId={member.id} name={member.fullName} hint={member.email} section="mesaj" />
          ))}
        </View>
      ) : null}

      {data && data.staleMembers.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Eyebrow>{`${data.staleAfterDays} gündür kayıt girmeyenler`}</Eyebrow>
          {data.staleMembers.map((member) => (
            <StudentLink key={member.id} memberId={member.id} name={member.fullName} hint={member.email} />
          ))}
        </View>
      ) : null}

      {data && data.pendingMembers.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <Eyebrow>Onay bekleyenler</Eyebrow>
          {data.pendingMembers.map((member) => (
            <StudentLink key={member.id} memberId={member.id} name={member.fullName} hint={member.email} />
          ))}
        </View>
      ) : null}

      {data && attention.data && attention.data.items.length === 0 && data.awaitingReply.length === 0 && data.staleMembers.length === 0 ? (
        <Card>
          <Body muted>Bugün ilgilenmen gereken bir şey yok.</Body>
        </Card>
      ) : null}
    </Screen>
  )
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureValue}>{value}</Text>
      <Text style={styles.figureLabel}>{upper(label)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', gap: space.sm },
  figure: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  figureValue: { color: colors.textPrimary, fontSize: 22, fontWeight: '800' },
  figureLabel: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
})
