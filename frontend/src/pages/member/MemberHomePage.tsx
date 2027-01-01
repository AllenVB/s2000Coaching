import { Link } from 'react-router-dom'
import type { ComponentType } from 'react'

import { useMyUnreadMessages } from '@/api/messagesApi'
import { useMyTrainingPlan, useMyWorkoutLogs } from '@/api/trainingApi'
import { UpcomingAppointmentBanner } from '@/components/appointments/UpcomingAppointmentBanner'
import { AppDownloadCard } from '@/components/layout/AppDownload'
import { MuscleEmblem } from '@/components/muscle/MuscleEmblem'
import { RenewalNotice } from '@/components/member/MembershipCard'
import { MonthSummaryCard } from '@/components/member/MonthSummaryCard'
import { RecentRecordsCard } from '@/components/member/RecentRecordsCard'
import { TodayCard } from '@/components/member/TodayCard'
import { CameraIcon, ChartIcon, ChatIcon, DumbbellIcon, HistoryIcon, UserIcon } from '@/components/ui/icons'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'
import { todayIso } from '@/lib/date'
import { suggestedDayId } from '@/lib/workoutStats'

interface Tile {
  to: string
  title: string
  hint: string
  icon: ComponentType<{ className?: string }>
  badge?: number
}

/**
 * "Ana Menü": where a member lands. A greeting, today's workout and calories, every section as a big tile, and the
 * last days' records, and where to download the app once it is in a store. Nothing else: the starting questionnaire, the daily mood question, the first-steps list and the
 * goals and badges were taken out to keep it plain.
 */
export function MemberHomePage() {
  const { member } = useMemberProfileSync()
  const { data: unread } = useMyUnreadMessages()
  const { data: plan } = useMyTrainingPlan()
  const { data: logs } = useMyWorkoutLogs()
  const consented = Boolean(member?.healthDataConsentAt)
  // The day the entry opens on: today's if it is logged, otherwise the one after the last logged.
  const today = todayIso()
  const nextId = plan ? suggestedDayId(plan.days.map((day) => day.id), logs ?? [], today) : null
  const nextDay = plan?.days.find((day) => day.id === nextId)
  const loggedToday = Boolean(logs?.some((log) => log.performedOn === today && plan?.days.some((day) => day.id === log.dayId)))
  const firstName = member?.fullName.trim().split(/\s+/)[0] ?? ''

  const tiles: Tile[] = [
    { to: '/uye/planlarim', title: 'Planlarım', hint: 'Antrenman, beslenme, kardiyo', icon: DumbbellIcon },
    {
      to: `/uye/planlarim?sekme=antrenman&gorunum=gir${nextDay ? `&gun=${nextDay.id}` : ''}`,
      title: 'Antrenmanı Gir',
      hint: !nextDay ? 'Plan hazırlanıyor' : loggedToday ? 'Bugünkü kaydın hazır ✓' : `Sıradaki: ${nextDay.name}`,
      icon: HistoryIcon,
    },
    { to: '/uye/olcumlerim', title: 'Ölçümlerim', hint: 'Kilo, vücut ölçüleri', icon: ChartIcon },
    { to: '/uye/olcumlerim?sekme=fotograflar', title: 'Fotoğraflarım', hint: 'İlerleme fotoğrafları', icon: CameraIcon },
    { to: '/uye/mesajlar', title: 'Mesajlar', hint: 'Koçuna yaz', icon: ChatIcon, badge: unread?.unread ?? 0 },
    { to: '/uye/profil', title: 'Profil', hint: 'Bilgilerin ve hesabın', icon: UserIcon },
  ]

  return (
    <>
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">Ana Menü</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-text-primary sm:text-3xl">
          Merhaba {firstName}
        </h1>
      </div>
      <RenewalNotice />
      <AppDownloadCard />
      <UpcomingAppointmentBanner />
      <MuscleEmblem />
      {consented ? <TodayCard /> : null}

      <nav aria-label="Bölümler" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(({ to, title, hint, icon: Icon, badge }) => (
          <Link
            key={to}
            to={to}
            viewTransition
            className="group relative flex min-h-[112px] flex-col justify-between rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-primary/50 active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-bold text-text-primary">{title}</span>
              <span className="mt-0.5 block text-xs leading-snug text-text-secondary">{hint}</span>
            </span>
            {badge ? (
              <span
                aria-label={`${badge} okunmamış`}
                className="absolute right-3 top-3 inline-flex min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold leading-6 text-canvas"
              >
                {badge > 9 ? '9+' : badge}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>

      {consented ? <RecentRecordsCard /> : null}
      {consented ? <MonthSummaryCard /> : null}
    </>
  )
}
