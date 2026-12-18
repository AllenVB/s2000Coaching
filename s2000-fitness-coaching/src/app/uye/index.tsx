import { router, type Href } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { openLog } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Card, Eyebrow, TextLink, Title } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { amountText, shortDayText, todayIso } from '@/lib/dates'
import { slotDay, slotTime } from '@/lib/inbox'
import { useAppointments, useUnreadMessages, useUnreadNotifications } from '@/lib/inboxQueries'
import { useIntake, useWorkoutLogs } from '@/lib/logQueries'
import { useNutritionPlan, useTrainingPlan } from '@/lib/queries'
import { useMonthlyRecords } from '@/lib/recordQueries'
import { firstName } from '@/lib/session'
import { upper } from '@/lib/text'
import { colors, radius, space } from '@/lib/theme'
import { summariseMonth } from '@/shared/memberMonth'
import { formatChange, trendsOf } from '@/shared/monthlyTrend'
import { exerciseCount, suggestedDayId } from '@/shared/workoutStats'
import { targetsOf } from '@/types/nutrition'

interface Tile {
  title: string
  hint: string
  onPress: () => void
  badge?: number
}

/**
 * "Ana Menü", where a member lands (website: MemberHomePage): a greeting, the next appointment, what today asks for,
 * every section as a big tile, and the last thirty days. What is read from health data (today's food, weight) shows
 * only with the explicit consent.
 */
export default function MemberHome() {
  const session = useMemberSession()
  const plan = useTrainingPlan()
  const logs = useWorkoutLogs()
  const unread = useUnreadMessages()
  const notifications = useUnreadNotifications()
  const appointments = useAppointments()
  // The moment the screen opened; a booking that has started since is still worth showing.
  const [openedAt] = useState(() => Date.now())
  if (!session) return null
  const consented = Boolean(session.member.healthDataConsentAt)
  const today = todayIso()
  const days = plan.data ? [...plan.data.days].sort((a, b) => a.dayOrder - b.dayOrder) : []
  const nextId = suggestedDayId(days.map((day) => day.id), logs.data ?? [], today)
  const nextDay = days.find((day) => day.id === nextId)
  const loggedToday = Boolean(logs.data?.some((log) => log.performedOn === today && days.some((day) => day.id === log.dayId)))
  const nextBooking = appointments.data?.mine.find((slot) => new Date(slot.startsAt).getTime() > openedAt)
  const bell = notifications.data?.unread ?? 0

  const tiles: Tile[] = [
    { title: 'Planlarım', hint: 'Antrenman, beslenme, kardiyo', onPress: () => router.push('/uye/planlar') },
    {
      title: 'Antrenmanı Gir',
      hint: !nextDay ? 'Plan hazırlanıyor' : loggedToday ? 'Bugünkü kaydın hazır ✓' : `Sıradaki: ${nextDay.name}`,
      onPress: () => openLog('gir', 'antrenman', nextDay ? { gun: nextDay.id } : {}),
    },
    { title: 'Ölçümlerim', hint: 'Kilo, vücut ölçüleri, fotoğraflar', onPress: () => router.push('/uye/olcumler') },
    { title: 'Mesajlar', hint: 'Koçuna yaz', onPress: () => router.push('/uye/mesajlar'), badge: unread.data?.unread ?? 0 },
    { title: 'Programlarım', hint: 'Kendi programını kur', onPress: () => router.push('/uye/program') },
    { title: 'Hesapla', hint: '1TM, protein, kalori', onPress: () => router.push('/uye/hesapla') },
  ]

  const refresh = () => {
    void plan.refetch()
    void logs.refetch()
    void unread.refetch()
    void notifications.refetch()
    void appointments.refetch()
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl tintColor={colors.primary} refreshing={logs.isRefetching} onRefresh={refresh} />}
      >
        <View style={styles.header}>
          <View style={{ flex: 1, gap: space.xs }}>
            <Eyebrow>Ana Menü</Eyebrow>
            <Title>Merhaba {firstName(session.member.fullName)}</Title>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={bell > 0 ? `Bildirimler, ${bell} okunmamış` : 'Bildirimler'}
            onPress={() => router.push('/bildirimler' as Href)}
            style={styles.bell}
          >
            <Text style={styles.bellIcon}>🔔</Text>
            {bell > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.badgeText}>{bell > 9 ? '9+' : bell}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {nextBooking ? (
          <Card style={styles.banner}>
            <Text style={styles.bannerText}>
              Randevun: <Text style={{ fontWeight: '800' }}>{slotDay(nextBooking.startsAt)} · {slotTime(nextBooking.startsAt)}</Text>
            </Text>
            <TextLink label="Ayrıntı" onPress={() => router.push('/uye/mesajlar?sekme=randevu')} />
          </Card>
        ) : null}

        {consented ? <TodayCard /> : null}

        <View style={styles.tiles}>
          {tiles.map((tile) => (
            <Pressable
              key={tile.title}
              accessibilityRole="button"
              accessibilityLabel={tile.badge ? `${tile.title}, ${tile.badge} okunmamış` : tile.title}
              onPress={tile.onPress}
              style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}
            >
              <View style={styles.tileBar} />
              <View style={{ gap: 2 }}>
                <Text style={styles.tileTitle}>{tile.title}</Text>
                <Text style={styles.tileHint}>{tile.hint}</Text>
              </View>
              {tile.badge ? (
                <View style={styles.tileBadge}>
                  <Text style={styles.badgeText}>{tile.badge > 9 ? '9+' : tile.badge}</Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        {consented ? <MonthCard /> : null}
        {consented ? <RecentWorkouts /> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

/** What today asks of the member: the workout (logged or which day is next) and today's calorie target and what is left. */
function TodayCard() {
  const today = todayIso()
  const logs = useWorkoutLogs()
  const nutrition = useNutritionPlan()
  const intake = useIntake()
  const todaysLog = logs.data?.find((log) => log.performedOn === today)
  const todaysIntake = intake.data?.find((row) => row.consumedOn === today)
  const kind = todaysIntake?.dayType ?? (todaysLog ? 'ANTRENMAN' : null)
  const target = nutrition.data && kind ? targetsOf(nutrition.data, kind === 'DINLENME' ? 'REST' : 'TRAINING').calories : null
  const eaten = todaysIntake?.calories ?? null
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Bugün</Eyebrow>
      <View style={{ gap: 4 }}>
        <Text style={styles.label}>{upper('Antrenman')}</Text>
        {todaysLog ? (
          <Text style={styles.line}>
            {todaysLog.dayName} kaydedildi ✓ · {exerciseCount(todaysLog)} hareket
          </Text>
        ) : (
          <TextLink label="Bugün için kayıt yok · Antrenmanı gir →" onPress={() => openLog('gir', 'antrenman')} />
        )}
      </View>
      <View style={{ gap: 4 }}>
        <Text style={styles.label}>{upper('Beslenme')}</Text>
        {!nutrition.data ? (
          <Text style={styles.line}>Beslenme planın hazırlanıyor.</Text>
        ) : !kind ? (
          <>
            <Text style={styles.line}>
              Antrenman günü {kcal(targetsOf(nutrition.data, 'TRAINING').calories)} · dinlenme günü {kcal(targetsOf(nutrition.data, 'REST').calories)}
            </Text>
            <TextLink label="Bugünü gir →" onPress={() => openLog('gir', 'beslenme')} />
          </>
        ) : target !== null && eaten !== null ? (
          <Text style={[styles.line, { color: target - eaten >= 0 ? colors.success : colors.warning, fontWeight: '700' }]}>
            {target - eaten >= 0 ? `Hedefe kalan: ${amountText(target - eaten)} kcal` : `Hedefi ${amountText(eaten - target)} kcal aştın`}
          </Text>
        ) : (
          <>
            <Text style={styles.line}>
              {kind === 'DINLENME' ? 'Dinlenme' : 'Antrenman'} günü hedefi: {kcal(target)}
            </Text>
            <TextLink label="Bugünü gir →" onPress={() => openLog('gir', 'beslenme')} />
          </>
        )}
      </View>
    </Card>
  )
}

function kcal(value: number | null): string {
  return value === null ? 'hedef yok' : `${amountText(value)} kcal`
}

/** "Son 30 gün": workout days against the thirty before, active weeks, and the weight's last change. */
function MonthCard() {
  const logs = useWorkoutLogs()
  const records = useMonthlyRecords()
  if (!logs.data) return null
  const summary = summariseMonth(
    logs.data.map((log) => log.performedOn),
    [],
    todayIso(),
  )
  const delta = summary.workoutDays - summary.previousWorkoutDays
  const weight = trendsOf(records.data ?? []).find((trend) => trend.key === 'weightKg')
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Son 30 gün</Eyebrow>
      <View style={styles.figures}>
        <Figure
          label="Antrenman"
          value={`${summary.workoutDays} gün`}
          hint={summary.previousWorkoutDays > 0 || summary.workoutDays > 0 ? (delta === 0 ? 'önceki 30 günle aynı' : `önceki 30 güne göre ${delta > 0 ? '+' : ''}${delta}`) : undefined}
        />
        <Figure label="Aktif hafta" value={`${summary.activeWeeks} / 4`} hint="en az bir antrenman" />
        <Figure
          label="Kilo"
          value={weight?.change != null ? `${formatChange(weight.change)} kg` : weight ? `${amountText(weight.latest.value)} kg` : '—'}
          hint={weight?.change != null ? 'son ölçüye göre' : undefined}
        />
      </View>
    </Card>
  )
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.label}>{upper(label)}</Text>
      <Text style={styles.figureValue}>{value}</Text>
      {hint ? <Text style={styles.tileHint}>{hint}</Text> : null}
    </View>
  )
}

function RecentWorkouts() {
  const logs = useWorkoutLogs()
  const recent = [...(logs.data ?? [])].sort((a, b) => b.performedOn.localeCompare(a.performedOn)).slice(0, 3)
  if (recent.length === 0) return null
  return (
    <Card style={{ gap: space.sm }}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Eyebrow>Son antrenmanların</Eyebrow>
        </View>
        <TextLink label="Tümü" onPress={() => openLog('gecmis', 'antrenman')} />
      </View>
      {recent.map((log) => (
        <View key={log.id} style={styles.recent}>
          <Text style={styles.line}>{log.dayName}</Text>
          <Text style={styles.tileHint}>
            {shortDayText(log.performedOn)} · {exerciseCount(log)} hareket{log.coachReaction ? ` · ${log.coachReaction}` : ''}
          </Text>
        </View>
      ))}
    </Card>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bell: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bellIcon: { fontSize: 20 },
  bellBadge: { position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: colors.canvas, fontSize: 11, fontWeight: '900' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: 'rgba(255, 107, 44, 0.4)' },
  bannerText: { flex: 1, color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    width: '47.5%',
    minHeight: 112,
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  tileBar: { width: 28, height: 4, borderRadius: 2, backgroundColor: colors.primary },
  tileTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  tileHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 16 },
  tileBadge: { position: 'absolute', top: space.md, right: space.md, minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  label: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  line: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  figures: { flexDirection: 'row', gap: space.sm },
  figure: { flex: 1, gap: 2 },
  figureValue: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  recent: { gap: 2, paddingVertical: 4 },
})
