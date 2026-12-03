import { useMemo } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useMemberLogout } from '@/api/memberAuthApi'
import { useMyUnreadMessages } from '@/api/messagesApi'
import { MemberNotificationBell } from '@/components/member/MemberNotificationBell'
import { PortalHeader } from '@/components/layout/PortalHeader'
import { PortalSidebarNav, PortalTabBar, type PortalNavItem } from '@/components/layout/PortalNav'
import { useFlushPendingWorkouts } from '@/api/trainingApi'
import { clearCachedPlan } from '@/lib/offline'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { MemberAuthProvider, useMemberAuth } from '@/context/MemberAuthContext'
import { ChartIcon, ChatIcon, DumbbellIcon, HomeIcon, UserIcon } from '@/components/ui/icons'
import { forgetNativePushDevice } from '@/api/pushApi'
import { isNativeApp } from '@/lib/native'
import { clearAppBadge } from '@/lib/appBadge'
import { markSignedOutByHand } from '@/lib/biometricLogin'
import { forgetDeviceSettings, reminderSettings } from '@/lib/deviceSettings'
import { applyReminders } from '@/lib/localReminders'
import { MemberNativeSync } from '@/components/member/MemberNativeSync'

/**
 * The header shows the first name only. On one line, "Muhammed Ali Yıldırım" is 218px wide and the header has 87–157px
 * between the logo and the controls on a phone, so the full name was cut at every width; the first name always fits,
 * and the full name is on Profil.
 */
function firstNameOf(fullName: string | undefined): string {
  return fullName?.trim().split(/\s+/)[0] ?? ''
}

const home: PortalNavItem = { to: '/uye', label: 'Ana Menü', icon: HomeIcon, end: true, center: true }
const plans: PortalNavItem = { to: '/uye/planlarim', label: 'Planlarım', shortLabel: 'Planlar', icon: DumbbellIcon }
const measurements: PortalNavItem = { to: '/uye/olcumlerim', label: 'Ölçümlerim', shortLabel: 'Ölçüm', icon: ChartIcon }
const messages: PortalNavItem = { to: '/uye/mesajlar', label: 'Mesajlar', icon: ChatIcon }
const profile: PortalNavItem = { to: '/uye/profil', label: 'Profil', icon: UserIcon }

/** The desktop sidebar: Ana Menü first, then every section. */
const sidebarItems = [home, plans, measurements, messages, profile]
/**
 * The phone's tab bar: five places with Ana Menü in the middle, as a raised button. Workouts, food and cardio are
 * entered on Planlarım (the "+" there), body figures on Ölçümlerim.
 */
const tabBarItems = [plans, measurements, home, messages, profile]

/** Shell for every `/uye/*` route: sign-in gate, then sidebar (desktop) or tab bar (phone). */
export function MemberAreaLayout() {
  return (
    <MemberAuthProvider>
      <MemberAreaShell />
    </MemberAuthProvider>
  )
}

function MemberAreaShell() {
  // The page fades in again whenever the address changes: each member page is a leaf with no nested routes of
  // its own, so replaying the whole thing is safe.
  const { pathname } = useLocation()
  const pageKey = pathname
  const { session, signOut } = useMemberAuth()
  const logout = useMemberLogout()
  const { data: unread } = useMyUnreadMessages()

  const withBadge = useMemo(() => {
    const count = unread?.unread ?? 0
    return (list: PortalNavItem[]) => list.map((item) => (item.to === '/uye/mesajlar' ? { ...item, badge: count } : item))
  }, [unread])
  const sideItems = useMemo(() => withBadge(sidebarItems), [withBadge])
  const barItems = useMemo(() => withBadge(tabBarItems), [withBadge])
  useFlushPendingWorkouts()
  const online = useOnlineStatus()

  if (!session) {
    return <Navigate to="/giris" replace />
  }

  const handleLogout = async () => {
    // Sign out locally regardless of the response: the stored token is useless to us either way.
    clearCachedPlan(session.member.id)
    // In the app, this phone stops getting this member's notifications (needs the session, so it goes first).
    if (isNativeApp()) {
      markSignedOutByHand()
      await forgetNativePushDevice(session.token)
      // The icon's number and this member's own reminders and step import do not stay for whoever signs in next.
      void clearAppBadge()
      forgetDeviceSettings()
      void applyReminders(reminderSettings()).catch(() => undefined)
    }
    logout.mutate({ token: session.token }, { onSettled: () => signOut() })
  }

  return (
    <>
      <PortalHeader
        eyebrow="Üye Alanı"
        title={firstNameOf(session.member.fullName)}
        titleTo="/uye/profil"
        action={
          <>
            <MemberNotificationBell />
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
              className="h-10 rounded-full border border-border bg-surface/70 px-4 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-white/25 hover:text-text-primary disabled:opacity-50 sm:h-9"
            >
              {logout.isPending ? 'Çıkılıyor…' : 'Çıkış Yap'}
            </button>
          </>
        }
      />

      {isNativeApp() ? <MemberNativeSync /> : null}

      {online ? null : (
        <p className="bg-warning/15 px-4 py-2 text-center print:hidden text-xs font-medium text-warning">
          Çevrimdışısın — son yüklenen planın gösteriliyor; kaydettiğin antrenmanlar bağlantı gelince gönderilir.
        </p>
      )}

      <div className="mx-auto flex w-full max-w-[1280px] gap-8 px-4 pb-[calc(7.5rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] pt-8 sm:px-6 lg:px-8 lg:pb-14 print:max-w-none print:p-0">
        <aside className="hidden w-56 shrink-0 lg:block print:hidden">
          <div className="sticky top-24 rounded-2xl border border-border bg-surface p-3">
            <PortalSidebarNav items={sideItems} />
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div key={pageKey} className="route-fade">
            <Outlet />
          </div>
        </main>
      </div>

      <PortalTabBar items={barItems} />
    </>
  )
}
