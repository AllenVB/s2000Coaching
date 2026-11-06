import { Link, NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom'

import { useMember } from '@/api/adminMembersApi'
import { MemberStatusBadge } from '@/components/member/MemberStatusBadge'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { formatDate } from '@/lib/date'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'
import type { Member } from '@/types/member'

interface MemberDetailContext {
  member: Member
}

/** Child tabs read the loaded member from here instead of each refetching it. */
export function useMemberDetail(): MemberDetailContext {
  return useOutletContext<MemberDetailContext>()
}

interface DetailTab {
  to: string
  label: string
  end?: boolean
}

/**
 * Twelve tabs in one row wrapped to three lines on a phone. They are now four groups, each opening on its first tab,
 * with the group's own tabs underneath. The addresses did not change, so links and bookmarks still work.
 */
const tabGroups: { label: string; tabs: DetailTab[] }[] = [
  {
    label: 'Üye',
    tabs: [
      { to: '.', label: 'Profil', end: true },
      { to: 'mesajlar', label: 'Mesajlar' },
      { to: 'notlar', label: 'Notlar' },
    ],
  },
  {
    label: 'Program',
    tabs: [
      { to: 'antrenman', label: 'Antrenman' },
      { to: 'beslenme', label: 'Beslenme' },
    ],
  },
  {
    label: 'Takip',
    tabs: [
      { to: 'olcumler', label: 'Ölçümler' },
      { to: 'aylik-veriler', label: 'Aylık Veriler' },
      { to: 'haftalik', label: 'Haftalık' },
      { to: 'form-kontrol', label: 'Form' },
    ],
  },
  {
    label: 'Gelişim',
    tabs: [
      { to: 'analiz', label: 'Analiz' },
      { to: 'fotograflar', label: 'Fotoğraflar' },
      { to: 'degisimlerim', label: 'Değişimlerim' },
    ],
  },
]

/** The group whose tab matches the address; the first group (Profil) when none does. */
function activeGroupIndex(pathname: string, memberId: string | undefined): number {
  const rest = pathname.replace(new RegExp(`^/yonetim/uyeler/${memberId ?? ''}/?`), '').split('/')[0]
  const index = tabGroups.findIndex((group) =>
    group.tabs.some((tab) => (tab.to === '.' ? rest === '' : tab.to === rest)),
  )
  return index === -1 ? 0 : index
}

/** Everything the coach does for one member happens under this page. */
export function MemberDetailPage() {
  const { memberId } = useParams<{ memberId: string }>()
  const { data: member, isLoading, isError, error } = useMember(memberId)
  const { pathname } = useLocation()
  usePageMeta({ title: `${member?.fullName ?? 'Üye'} — ${BRAND_NAME}`, noindex: true })
  const groupIndex = activeGroupIndex(pathname, memberId)
  useSignOutOn401(error)

  return (
    <>
      <Link
        to="/yonetim/uyeler"
        className="mb-4 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted transition-colors hover:text-text-primary"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Üyeler
      </Link>

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : isError ? (
        <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
          Üye yüklenemedi: {error.message}
        </p>
      ) : member ? (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-text-primary sm:text-3xl">
                  {member.fullName}
                </h1>
                <MemberStatusBadge status={member.status} />
                <Link
                  to="cikti"
                  className="inline-flex min-h-10 items-center rounded-lg border border-border-strong px-3 text-xs font-semibold uppercase tracking-wide text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary"
                >
                  Plan Çıktısı
                </Link>
              </div>
              <p className="mt-2 break-all text-sm text-text-secondary">{member.email}</p>
              <p className="mt-0.5 text-xs text-text-muted">
                {member.phone ? `${member.phone} · ` : ''}Kayıt: {formatDate(member.createdAt)}
                {member.verifiedAt ? ` · Onay: ${formatDate(member.verifiedAt)}` : ''}
              </p>
            </div>
          </div>

          <nav aria-label="Üye bölümleri" className="mb-6 space-y-2 border-b border-border pb-3">
            <div className="grid grid-cols-4 gap-1.5">
              {tabGroups.map((group, index) => (
                <Link
                  key={group.label}
                  to={group.tabs[0].to}
                  aria-current={index === groupIndex ? 'true' : undefined}
                  className={`flex min-h-11 items-center justify-center rounded-lg px-2 text-xs font-bold uppercase tracking-wide transition-colors ${
                    index === groupIndex ? 'bg-primary text-canvas' : 'bg-white/5 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {group.label}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tabGroups[groupIndex].tabs.map((tab) => (
                <NavLink
                  key={tab.label}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `inline-flex min-h-10 items-center rounded-lg px-3.5 text-xs font-semibold tracking-wide transition-colors ${
                      isActive ? 'bg-white/10 text-primary' : 'text-text-secondary hover:bg-white/5 hover:text-text-primary'
                    }`
                  }
                >
                  {tab.label}
                </NavLink>
              ))}
            </div>
          </nav>

          <Outlet context={{ member } satisfies MemberDetailContext} />
        </>
      ) : null}
    </>
  )
}
