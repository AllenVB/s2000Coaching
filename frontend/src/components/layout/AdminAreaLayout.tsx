import { useMemo } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

import { useLeads } from '@/api/leadsApi'
import { CoachActivityBell } from '@/components/admin/CoachActivityBell'
import { useCoachUnreadMessages } from '@/api/messagesApi'

import { PortalHeader } from '@/components/layout/PortalHeader'
import { PortalSidebarNav, PortalTabBar, type PortalNavItem } from '@/components/layout/PortalNav'
import { AdminAuthProvider, useAdminAuth } from '@/context/AdminAuthContext'
import { useAdminSignOut } from '@/hooks/useAdminSession'
import {
  ChartIcon,
  ChatIcon,
  ClipboardIcon,
  DumbbellIcon,
  HomeIcon,
  ReceiptIcon,
  SettingsIcon,
  UsersIcon,
} from '@/components/ui/icons'

/**
 * Management in groups rather than one list of fourteen. The order is the working day: what needs
 * answering, then the programmes, then the public site, then the money, then settings. The phone
 * tab bar shows only the five that are not `desktopOnly`, so it stays thumb-sized.
 */
const navItems: PortalNavItem[] = [
  { to: '/yonetim', label: 'Panel', icon: HomeIcon, end: true },

  { to: '/yonetim/uyeler', label: 'Üyeler', icon: UsersIcon, group: 'Üyeler' },
  { to: '/yonetim/mesajlar', label: 'Mesajlar', icon: ChatIcon, group: 'Üyeler' },
  { to: '/yonetim/basvurular', label: 'Başvurular', icon: UsersIcon, group: 'Üyeler', desktopOnly: true },
  { to: '/yonetim/uye-verileri', label: 'Üye Verileri', icon: ChartIcon, group: 'Üyeler', desktopOnly: true },

  { to: '/yonetim/programlar', label: 'Programlar', shortLabel: 'Program', icon: DumbbellIcon, group: 'Program' },
  { to: '/yonetim/sablonlar', label: 'Şablonlar', icon: ClipboardIcon, group: 'Program', desktopOnly: true },
  { to: '/yonetim/hareketler', label: 'Hareketler', icon: DumbbellIcon, group: 'Program', desktopOnly: true },
  { to: '/yonetim/tecrubelerim', label: 'Tecrübelerim', icon: ClipboardIcon, group: 'Site İçeriği', desktopOnly: true },

  { to: '/yonetim/siparisler', label: 'Siparişler', icon: ReceiptIcon, group: 'Satış', desktopOnly: true },

  { to: '/yonetim/ziyaretciler', label: 'Ziyaretçiler', icon: ChartIcon, group: 'Site' },
  { to: '/yonetim/ayarlar', label: 'Ayarlar', icon: SettingsIcon, group: 'Site' },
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
  // (/yonetim/uyeler/:id/antrenman, …), and switching tab must not rebuild the page that holds them. The first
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
          : item.to === '/yonetim/basvurular'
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
              onClick={handleSignOut}
              className="h-10 rounded-lg border border-border bg-surface px-3.5 sm:h-9 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-white/25 hover:text-text-primary"
            >
              Çıkış Yap
            </button>
          </>
        }
      />

      <div className="mx-auto flex w-full max-w-[1280px] gap-8 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-8 sm:px-6 lg:px-8 lg:pb-14 print:max-w-none print:p-0">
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
