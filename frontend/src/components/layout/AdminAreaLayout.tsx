import { useMemo } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useLeads } from '@/api/leadsApi'
import { CoachActivityBell } from '@/components/admin/CoachActivityBell'
import { useCoachUnreadMessages } from '@/api/messagesApi'

import { PortalHeader } from '@/components/layout/PortalHeader'
import { PortalSidebarNav, PortalTabBar, type PortalNavItem } from '@/components/layout/PortalNav'
import { AdminAuthProvider, useAdminAuth } from '@/context/AdminAuthContext'
import { useAdminSignOut } from '@/hooks/useAdminSession'
import { ChatIcon, DumbbellIcon, GlobeIcon, HomeIcon, ReceiptIcon, UsersIcon } from '@/components/ui/icons'

/**
 * Management in six pages, the order of a working day: what is waiting, the students, the plans, the conversations,
 * the sales, the site. Every page fits the phone's tab bar, so nothing hides behind a "more" button.
 */
const navItems: PortalNavItem[] = [
  { to: '/yonetim', label: 'Panel', icon: HomeIcon, end: true },
  { to: '/yonetim/ogrenciler', label: 'Öğrenciler', shortLabel: 'Öğrenci', icon: UsersIcon },
  { to: '/yonetim/planlar', label: 'Planlar', shortLabel: 'Plan', icon: DumbbellIcon },
  { to: '/yonetim/mesajlar', label: 'Mesajlar', shortLabel: 'Mesaj', icon: ChatIcon },
  { to: '/yonetim/satis', label: 'Satış', icon: ReceiptIcon },
  { to: '/yonetim/site', label: 'Site', icon: GlobeIcon },
]

/** Shell for every `/yonetim/*` route: management-key gate, then the section navigation. */
export function AdminAreaLayout() {
  return (
    <AdminAuthProvider>
      <AdminAreaShell />
    </AdminAuthProvider>
  )
}

function AdminAreaShell() {
  // Replays the fade on a change of section, not on every address: a member's page has its tabs as nested routes
  // (/yonetim/ogrenciler/:id/planlar, …), and switching tab must not rebuild the page that holds them. The first
  // three parts of the path name the section.
  const { pathname } = useLocation()
  const pageKey = pathname.split('/').slice(0, 3).join('/')
  const { session, token } = useAdminAuth()
  const handleSignOut = useAdminSignOut()
  const { data: unread } = useCoachUnreadMessages()
  const { data: leads } = useLeads()
  const newLeads = leads?.filter((lead) => lead.status === 'NEW').length ?? 0

  const items = useMemo(
    () =>
      navItems.map((item) =>
        item.to === '/yonetim/mesajlar'
          ? { ...item, badge: unread?.unread ?? 0 }
          : item.to === '/yonetim/satis'
            ? { ...item, badge: newLeads }
            : item,
      ),
    [unread, newLeads],
  )

  // There is one sign-in page for everybody; management has no entrance of its own.
  if (!token) {
    return <Navigate to="/giris" replace />
  }

  return (
    <>
      <PortalHeader
        eyebrow="Yönetim"
        title={session?.coach.fullName ?? 'Koç Paneli'}
        action={
          <>
            <CoachActivityBell />
            <button
              type="button"
              onClick={() => handleSignOut({ forgetPush: true })}
              className="h-10 rounded-full border border-border bg-surface/70 px-4 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-white/25 hover:text-text-primary sm:h-9"
            >
              Çıkış Yap
            </button>
          </>
        }
      />

      <div className="mx-auto flex w-full max-w-[1280px] gap-8 px-4 pb-[calc(7.5rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] pt-8 sm:px-6 lg:px-8 lg:pb-14 print:max-w-none print:p-0">
        <aside className="hidden w-56 shrink-0 lg:block print:hidden">
          <div className="sticky top-24 rounded-2xl border border-border bg-surface p-3">
            <PortalSidebarNav items={items} />
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div key={pageKey} className="route-fade">
            <Outlet />
          </div>
        </main>
      </div>

      <PortalTabBar items={items} />
    </>
  )
}
