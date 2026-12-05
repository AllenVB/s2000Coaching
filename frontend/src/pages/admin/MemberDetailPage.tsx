import { Link, NavLink, Outlet, useLocation, useOutletContext, useParams } from 'react-router-dom'

import { useMember } from '@/api/adminMembersApi'
import { MemberStatusBadge } from '@/components/member/MemberStatusBadge'
import { ChipStrip } from '@/components/ui/ChipStrip'
import { ArrowLeftIcon } from '@/components/ui/icons'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { formatDate } from '@/lib/date'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'
import { formatMemberNumber, type Member } from '@/types/member'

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
 * A student's file in four parts, as in the mobile app. "Özet" is everything at a glance and the place a revision starts; "Planlar" holds
 * the three plans with their editors; "Takip" is what the student logged and how the numbers move; "Bilgiler" the profile, membership
 * and account, with the conversation and the coach's own notes beside it.
 */
const tabGroups: { label: string; tabs: DetailTab[] }[] = [
  { label: 'Özet', tabs: [{ to: '.', label: 'Özet', end: true }] },
  { label: 'Planlar', tabs: [{ to: 'planlar', label: 'Planlar' }] },
  {
    label: 'Takip',
    tabs: [
      { to: 'antrenmanlar', label: 'Antrenmanlar' },
      { to: 'beslenme-kayitlari', label: 'Beslenme' },
      { to: 'olcumler', label: 'Ölçümler' },
      { to: 'aylik-veriler', label: 'Aylık' },
      { to: 'haftalik', label: 'Haftalık' },
      { to: 'fotograflar', label: 'Fotoğraflar' },
      { to: 'form-kontrol', label: 'Form' },
      { to: 'analiz', label: 'Analiz' },
      { to: 'degisimlerim', label: 'Değişimler' },
    ],
  },
  {
    label: 'Bilgiler',
    tabs: [
      { to: 'bilgiler', label: 'Bilgiler' },
      { to: 'mesajlar', label: 'Mesajlar' },
      { to: 'notlar', label: 'Notlar' },
    ],
  },
]

/** The group whose tab matches the address; the first group (Özet) when none does. */
function activeGroupIndex(pathname: string, memberId: string | undefined): number {
  const rest = pathname.replace(new RegExp(`^/yonetim/ogrenciler/${memberId ?? ''}/?`), '').split('/')[0]
  const index = tabGroups.findIndex((group) =>
    group.tabs.some((tab) => (tab.to === '.' ? rest === '' : tab.to === rest)),
  )
  return index === -1 ? 0 : index
}

/** Digits of a phone number as WhatsApp's links want them, Turkish numbers written locally made international. */
function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 10) return null
  if (digits.startsWith('90')) return digits
  if (digits.startsWith('0')) return `9${digits}`
  return digits.length === 10 ? `90${digits}` : digits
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
        to="/yonetim/ogrenciler"
        className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-muted transition-colors hover:text-text-primary"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Öğrenciler
      </Link>

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : isError ? (
        <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
          Üye yüklenemedi: {error.message}
        </p>
      ) : member ? (
        <>
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight text-text-primary sm:text-3xl">
                  {member.fullName}
                </h1>
                <MemberStatusBadge status={member.status} />
              </div>
              <p className="mt-1 text-xs text-text-muted">
                {formatMemberNumber(member.memberNumber)} · Kayıt: {formatDate(member.createdAt)}
                {member.age ? ` · ${member.age} yaş` : ''}
                {member.heightCm ? ` · ${member.heightCm} cm` : ''}
                {member.weightKg ? ` · ${String(member.weightKg).replace('.', ',')} kg` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <a href={`mailto:${member.email}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs text-text-secondary hover:border-border-strong hover:text-text-primary">
                  {member.email}
                </a>
                {member.phone ? (
                  <a href={`tel:${member.phone}`} className="inline-flex min-h-10 items-center rounded-full border border-border px-3 text-xs text-text-secondary hover:border-border-strong hover:text-text-primary">
                    {member.phone}
                  </a>
                ) : null}
                {member.phone && whatsappNumber(member.phone) ? (
                  <a
                    href={`https://wa.me/${whatsappNumber(member.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center rounded-full border border-success/40 px-3 text-xs font-semibold text-success hover:bg-success/10"
                  >
                    WhatsApp
                  </a>
                ) : null}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="mesajlar" className="inline-flex min-h-10 items-center rounded-full border border-border-strong px-4 text-xs font-semibold uppercase tracking-wide text-text-primary hover:border-primary/60">
                Mesaj yaz
              </Link>
              <Link to="planlar" className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-xs font-bold uppercase tracking-wide text-canvas hover:bg-primary-hover">
                Planları düzenle
              </Link>
            </div>
          </div>

          {member.deletionRequestedAt ? (
            <p role="alert" className="mb-4 rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs leading-relaxed text-text-primary">
              <strong className="text-error">Silme talebi:</strong> {formatDate(member.deletionRequestedAt)} tarihinde hesabının ve
              verilerinin silinmesini istedi. Silmek için{' '}
              <Link to="bilgiler" className="font-semibold text-primary hover:underline">
                Bilgiler
              </Link>{' '}
              sekmesinin altındaki "Üyeyi Sil"i kullan; öğrenci talebini geri alırsa bu not kalkar.
            </p>
          ) : null}

          <nav aria-label="Üye bölümleri" className="mb-6 space-y-2 border-b border-border pb-3">
            <div className="grid grid-cols-4 gap-1">
              {tabGroups.map((group, index) => (
                <Link
                  key={group.label}
                  to={group.tabs[0].to}
                  aria-current={index === groupIndex ? 'true' : undefined}
                  className={`flex min-h-11 items-center justify-center rounded-lg px-1 text-xs font-bold tracking-wide transition-colors sm:uppercase ${
                    index === groupIndex ? 'bg-primary text-canvas' : 'bg-white/5 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {group.label}
                </Link>
              ))}
            </div>
            {tabGroups[groupIndex].tabs.length > 1 ? (
            <ChipStrip label="Bölümün parçaları">
              {tabGroups[groupIndex].tabs.map((tab) => (
                <NavLink
                  key={tab.label}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border-strong text-text-secondary hover:border-primary/60 hover:text-text-primary'
                    }`
                  }
                >
                  {tab.label}
                </NavLink>
              ))}
            </ChipStrip>
            ) : null}
          </nav>

          <div key={pathname} className="tab-fade">
            <Outlet context={{ member } satisfies MemberDetailContext} />
          </div>
        </>
      ) : null}
    </>
  )
}
