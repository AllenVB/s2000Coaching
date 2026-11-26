import { useState } from 'react'
import { Link } from 'react-router-dom'

import { useAdminDashboard } from '@/api/adminMembersApi'
import { AttentionPanel } from '@/components/admin/AttentionPanel'
import { CoachPushCard } from '@/components/admin/CoachPushCard'
import { CommunicationCard } from '@/components/admin/CommunicationCard'
import { TodayAgendaCard } from '@/components/admin/TodayAgendaCard'
import { MemberStatusBadge } from '@/components/member/MemberStatusBadge'
import { Disclosure } from '@/components/ui/Disclosure'
import { PageHeading } from '@/components/ui/PageHeading'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { formatDate } from '@/lib/date'
import { formatMinor } from '@/lib/money'
import type { Member } from '@/types/member'

/** Opens on the only question that matters first thing: who needs attention today. */
export function AdminDashboardPage() {
  const { data, isLoading, isError, error } = useAdminDashboard()
  useSignOutOn401(error)

  return (
    <>
      <PageHeading
        title="Panel"
        description="Bugün kimin sana ihtiyacı var."
      />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((index) => (
            <div key={index} className="h-28 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      ) : isError ? (
        <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
          Panel yüklenemedi: {error.message}
        </p>
      ) : data ? (
        <div className="space-y-5">
          <CoachPushCard compact />

          {/* Three numbers in one row, each a door to where it is dealt with. */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <StatCard to="/yonetim/ogrenciler" label="Aktif üye" value={data.activeMembers} hint={`toplam ${data.totalMembers}`} />
            <StatCard to="/yonetim/mesajlar" label="Cevap bekleyen" value={data.awaitingReply.length} warn />
            <StatCard to="/yonetim/ogrenciler" label="Onay bekleyen" value={data.pendingMembers.length} warn />
          </div>

          <TodayAgendaCard />

          <AttentionPanel />

          {/* Only when someone is in it: an empty box with three empty tabs is noise. */}
          {data.pendingMembers.length + data.awaitingReply.length + data.staleMembers.length > 0 ? (
            <WaitingInbox
              groups={[
                { key: 'pending', label: 'Onay bekleyen', emptyLabel: 'Onay bekleyen üye yok.', members: data.pendingMembers, showStatus: true },
                { key: 'reply', label: 'Cevap bekleyen', emptyLabel: 'Cevap bekleyen mesaj yok.', members: data.awaitingReply },
                {
                  key: 'stale',
                  label: `${data.staleAfterDays} gündür ölçüm girmeyen`,
                  emptyLabel: 'Takipte gecikme yok.',
                  members: data.staleMembers,
                },
              ]}
            />
          ) : null}

          {/* Figures for a quiet moment, folded away. Members' latest workouts are in the bell, so they are not here. */}
          <Disclosure title="Daha fazla" hint="İletişim istatistikleri ve son siparişler">
            <CommunicationCard />
            <section>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-text-secondary">Son siparişler</h2>
              {data.recentOrders.length === 0 ? (
                <p className="text-sm italic text-text-muted">Henüz sipariş yok.</p>
              ) : (
                <ul className="space-y-2">
                  {data.recentOrders.slice(0, 5).map((order) => (
                    <li
                      key={order.orderNumber}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-4 py-3"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-text-primary">{order.customerName}</span>
                        <span className="block break-all text-xs text-text-secondary">
                          {order.packageName} · {formatDate(order.createdAt)}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-primary">{formatMinor(order.priceMinor)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link to="/yonetim/satis" className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
                Tüm satışlar →
              </Link>
            </section>
          </Disclosure>
        </div>
      ) : null}
    </>
  )
}

type InboxGroup = { key: string; label: string; emptyLabel: string; members: Member[]; showStatus?: boolean }

/**
 * Three lists that used to stack ("waiting for approval", "waiting for a reply", "no measurement lately") are one
 * card with a tab for each, so the panel is one list long instead of three. Opens on the first tab that has someone.
 */
function WaitingInbox({ groups }: { groups: InboxGroup[] }) {
  const firstWithPeople = groups.find((group) => group.members.length > 0)?.key ?? groups[0].key
  const [chosen, setChosen] = useState<string | null>(null)
  const active = groups.find((group) => group.key === (chosen ?? firstWithPeople)) ?? groups[0]

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">Bekleyenler</h2>
      <div role="tablist" aria-label="Bekleyenler" className="mb-4 flex flex-wrap gap-2">
        {groups.map((group) => {
          const selected = group.key === active.key
          return (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setChosen(group.key)}
              className={`min-h-10 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                selected ? 'glass-bubble border-white/10 text-text-primary' : 'border-border text-text-secondary hover:border-border-strong'
              }`}
            >
              {group.label} ({group.members.length})
            </button>
          )
        })}
      </div>
      {active.members.length === 0 ? (
        <p className="text-sm italic text-text-muted">{active.emptyLabel}</p>
      ) : (
        <ul role="tabpanel" className="space-y-2">
          {active.members.map((member) => (
            <li key={member.id}>
              <Link
                to={`/yonetim/ogrenciler/${member.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-4 py-3 transition-colors hover:border-white/20"
              >
                <span className="min-w-0">
                  <span className="block font-semibold text-text-primary">{member.fullName}</span>
                  <span className="block break-all text-xs text-text-secondary">{member.email}</span>
                </span>
                {active.showStatus ? <MemberStatusBadge status={member.status} /> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function StatCard({ to, label, value, hint, warn = false }: { to: string; label: string; value: number; hint?: string; warn?: boolean }) {
  return (
    <Link
      to={to}
      className="block min-w-0 rounded-2xl border border-border bg-surface px-3 py-3 transition-colors hover:border-white/20 sm:p-5"
    >
      <span className="block text-xs font-semibold leading-tight text-text-muted">{label}</span>
      <span
        className={`mt-1 block font-display text-2xl font-extrabold sm:text-3xl ${
          warn && value > 0 ? 'text-warning' : 'text-text-primary'
        }`}
      >
        {value}
      </span>
      {hint ? <span className="block truncate text-xs text-text-muted">{hint}</span> : null}
    </Link>
  )
}
