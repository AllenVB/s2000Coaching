import { Link } from 'react-router-dom'

import { useCommunicationMetrics } from '@/api/communicationApi'
import { formatMinutes } from '@/api/messagesApi'
import { formatDate } from '@/lib/date'

function percent(part: number, whole: number): string {
  return whole === 0 ? '—' : `%${Math.round((part * 100) / whole)}`
}

/** Whole days since `iso`, for "12 gün önce". */
function daysSince(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))
}

/**
 * "İletişim": how the coach and the students are keeping in touch, in four numbers, and who has not heard from the
 * coach (or written) in a week, each a tap away from their thread.
 */
export function CommunicationCard() {
  const { data, isLoading, isError } = useCommunicationMetrics()

  return (
    <section aria-label="İletişim" className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-text-primary">İletişim</h2>
        <span className="text-xs text-text-muted">Son 7 gün · {data?.activeStudents ?? '…'} aktif öğrenci</span>
      </div>
      {isLoading ? <div className="h-24 animate-pulse rounded-xl bg-surface-elevated" /> : null}
      {isError ? <p className="text-sm text-error">Yüklenemedi.</p> : null}
      {data ? (
        <>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Metric
              label="Öğrenci başına mesaj"
              value={data.messagesPerStudent.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}
              hint={`Sen ${data.coachMessages} · öğrenciler ${data.studentMessages}`}
            />
            <Metric
              label="Ort. cevap süresi"
              value={data.averageReplyMinutes != null ? formatMinutes(data.averageReplyMinutes) : '—'}
              hint={
                data.waitingOver24h > 0
                  ? `${data.waitingOver24h} yazışma 24 saatten uzun bekliyor`
                  : `Son 30 gün, ${data.replies} cevap`
              }
              warn={data.waitingOver24h > 0}
            />
            <Metric
              label="Haftalık takip"
              value={percent(data.checkInsSubmitted, data.activeStudents)}
              hint={`${formatDate(data.checkInWeek)} haftası · ${data.checkInsSubmitted}/${data.activeStudents}`}
            />
            <Metric
              label="7 gündür sessiz"
              value={String(data.silentCount)}
              hint={`Günlük durum: ${data.moodAnswered}/${data.activeStudents} cevapladı`}
              warn={data.silentCount > 0}
            />
          </dl>
          {data.silent.length > 0 ? (
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Bir hafta yazışılmayanlar</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {data.silent.map((student) => (
                  <li key={student.memberId}>
                    <Link
                      to={`/yonetim/mesajlar?uye=${student.memberId}`}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-text-primary transition-colors hover:border-primary/60"
                    >
                      {student.fullName}
                      <span className="text-text-muted">
                        · {student.lastMessageAt ? `${daysSince(student.lastMessageAt)} gün` : 'hiç yazışılmadı'}
                      </span>
                    </Link>
                  </li>
                ))}
                {data.silentCount > data.silent.length ? (
                  <li className="inline-flex min-h-10 items-center px-1 text-xs text-text-muted">ve {data.silentCount - data.silent.length} kişi daha</li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

function Metric({ label, value, hint, warn = false }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-elevated p-3">
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={`mt-1 font-display text-2xl font-extrabold ${warn ? 'text-warning' : 'text-text-primary'}`}>{value}</dd>
      <dd className="mt-0.5 text-xs text-text-secondary">{hint}</dd>
    </div>
  )
}
