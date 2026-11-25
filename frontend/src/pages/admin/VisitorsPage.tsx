import { useState } from 'react'
import { Link } from 'react-router-dom'

import { useAcquisitions, useAnalyticsSummary, type Acquisition, type AnalyticsSummary, type Count } from '@/api/analyticsApi'
import { PageHeading } from '@/components/ui/PageHeading'
import { useSignOutOn401 } from '@/hooks/useAdminSession'
import { formatDateTime } from '@/lib/date'

const PERIODS = [7, 30, 90] as const

const DEVICE_LABELS: Record<string, string> = { MOBILE: 'Telefon', TABLET: 'Tablet', DESKTOP: 'Bilgisayar' }

const numberFormat = new Intl.NumberFormat('tr-TR')

let regionNames: Intl.DisplayNames | null = null
function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(['tr'], { type: 'region' })
    return regionNames.of(code) ?? code
  } catch {
    return code
  }
}

/**
 * Who comes to the public site and what they do there, and which of them left their details. The first half is
 * anonymous counting (no names, no addresses: see lib/analytics.ts); the people in the second half are only those who
 * filled in a form or signed up themselves, with where they came from.
 */
export function VisitorsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30)
  const { data, isLoading, isError, error } = useAnalyticsSummary(days)
  const people = useAcquisitions()
  useSignOutOn401(error)

  return (
    <>
      {embedded ? null : (
        <PageHeading
          title="Ziyaretçiler"
          description="Sitene kaç kişi geliyor, nereden geliyor, paketlere ulaşıyor mu. İsim ve iletişim bilgisi yalnızca formu kendisi dolduranlar için görünür."
        />
      )}

      <div role="tablist" aria-label="Dönem" className="mb-6 flex flex-wrap gap-2">
        {PERIODS.map((period) => (
          <button
            key={period}
            type="button"
            role="tab"
            aria-selected={period === days}
            onClick={() => setDays(period)}
            className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors ${
              period === days ? 'glass-bubble border-white/10 text-text-primary' : 'border-border text-text-secondary hover:border-border-strong'
            }`}
          >
            Son {period} gün
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
      ) : isError ? (
        <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">Yüklenemedi: {error.message}</p>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Ziyaretçi" value={data.totals.visitors} hint="Her gün bir kez sayılır" />
            <Stat label="Ziyaret" value={data.totals.visits} hint="Siteye her geliş" />
            <Stat label="Sayfa görüntüleme" value={data.totals.pageViews} hint="Açılan her sayfa" />
          </div>

          <DailyChart data={data} />
          <FunnelCard data={data} />

          <div className="grid gap-4 md:grid-cols-2">
            <CountList title="En çok bakılan sayfalar" rows={data.pages} />
            <CountList title="Nereden geliyorlar" rows={data.sources} empty="Henüz ziyaret yok." />
            <CountList
              title="Ülkeler"
              rows={data.countries.map((row) => ({ ...row, label: countryName(row.label) }))}
              empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı (aşağıdaki nota bak).'}
            />
            <CountList title="Şehirler" rows={data.cities} empty={data.geoAvailable ? 'Henüz ziyaret yok.' : 'Konum bilgisi kapalı.'} />
            <CountList title="Cihaz" rows={data.devices.map((row) => ({ ...row, label: DEVICE_LABELS[row.label] ?? row.label }))} />
            <CountList title="Tarayıcı" rows={data.browsers} />
          </div>

          <PeopleCard people={people.data} loading={people.isLoading} />
          <PrivacyNote geoAvailable={data.geoAvailable} geoSource={data.geoSource ?? null} />
        </div>
      ) : null}
    </>
  )
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5">
      <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</span>
      <p className="mt-1.5 font-display text-3xl font-extrabold text-text-primary">{numberFormat.format(value)}</p>
      <p className="mt-1 text-xs text-text-muted">{hint}</p>
    </div>
  )
}

function DailyChart({ data }: { data: AnalyticsSummary }) {
  const max = Math.max(1, ...data.daily.map((day) => day.visitors))
  const first = data.daily[0]?.date
  const last = data.daily[data.daily.length - 1]?.date
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-text-primary">Günlük ziyaretçi</h2>
      <div
        className="flex h-32 items-end gap-px"
        role="img"
        aria-label={`Günlük ziyaretçi sayısı, ${first} ile ${last} arası. En yüksek gün ${max} ziyaretçi.`}
      >
        {data.daily.map((day) => (
          <div key={day.date} className="group relative flex h-full flex-1 items-end" title={`${day.date}: ${day.visitors} ziyaretçi`}>
            <div className="w-full rounded-t bg-primary/70 group-hover:bg-primary" style={{ height: `${Math.max(2, (day.visitors / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-text-muted">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </section>
  )
}

function FunnelCard({ data }: { data: AnalyticsSummary }) {
  const f = data.funnel
  const steps = [
    { label: 'Siteye gelen', value: f.visitors, note: 'ziyaretçi' },
    { label: 'Paketleri gören', value: f.viewedPackages, note: 'ziyaretçi' },
    { label: 'Paket seçen', value: f.addedPackage, note: 'ziyaretçi' },
    { label: 'Ödeme penceresini açan', value: f.openedCheckout, note: 'ziyaretçi' },
    { label: 'Ön değerlendirme isteyen', value: f.leads, note: 'başvuru' },
    { label: 'Kayıt olan', value: f.registrations, note: 'üye' },
    { label: 'Ödeme yapan', value: f.paidOrders, note: 'sipariş' },
  ]
  const top = Math.max(1, f.visitors)
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Satışa giden yol</h2>
      <p className="mb-4 text-xs text-text-muted">
        İlk dört adım ölçülen ziyaretçi, son üçü kendi kayıtların (aynı dönemde). Ziyaret sayılmayan biri (örneğin izlenmek
        istemeyen) yine de kayıt olabilir, bu yüzden oranlar yaklaşıktır.
      </p>
      <ul className="space-y-2.5">
        {steps.map((step) => (
          <li key={step.label}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="text-text-primary">{step.label}</span>
              <span className="text-text-secondary">
                <strong className="text-text-primary">{numberFormat.format(step.value)}</strong> {step.note}
                {f.visitors > 0 ? ` · %${Math.round((step.value / top) * 1000) / 10}` : ''}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (step.value / top) * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function CountList({ title, rows, empty = 'Veri yok.' }: { title: string; rows: Count[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((row) => row.count))
  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm italic text-text-muted">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-text-primary">{row.label}</span>
                <span className="shrink-0 text-text-secondary">{numberFormat.format(row.count)}</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/5">
                <div className="h-full rounded-full bg-primary/60" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function placeOf(person: Acquisition): string {
  const city = person.city ?? person.region
  const country = person.country ? countryName(person.country) : null
  return [city, country].filter(Boolean).join(', ') || 'Konum bilinmiyor'
}

function PeopleCard({ people, loading }: { people: Acquisition[] | undefined; loading: boolean }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Son başvuranlar ve kayıt olanlar</h2>
      <p className="mb-4 text-xs text-text-muted">Formu doldurup ya da hesap açıp kendi bilgisini verenler ve hangi bağlantıdan geldikleri.</p>
      {loading ? (
        <div className="h-24 animate-pulse rounded-xl bg-white/5" />
      ) : !people || people.length === 0 ? (
        <p className="text-sm italic text-text-muted">Henüz kaynağı kaydedilmiş başvuru ya da kayıt yok.</p>
      ) : (
        <ul className="space-y-2">
          {people.map((person) => (
            <li key={person.id}>
              <Link
                to={person.kind === 'MEMBER' ? `/yonetim/ogrenciler/${person.subjectId}` : '/yonetim/satis'}
                className="block rounded-xl border border-border bg-surface-elevated px-4 py-3 transition-colors hover:border-white/20"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="font-semibold text-text-primary">{person.name ?? 'Silinmiş kayıt'}</span>
                  <span className="text-xs text-text-muted">{formatDateTime(person.createdAt)}</span>
                </span>
                <span className="mt-1 block break-all text-xs text-text-secondary">
                  {[person.email, person.phone].filter(Boolean).join(' · ') || '—'}
                </span>
                <span className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  <Chip>{person.kind === 'MEMBER' ? 'Üye' : 'Başvuru'}</Chip>
                  {person.paid ? <Chip tone="good">Ödeme yaptı</Chip> : null}
                  <Chip>Kaynak: {person.source}</Chip>
                  <Chip>{placeOf(person)}</Chip>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Chip({ children, tone = 'plain' }: { children: React.ReactNode; tone?: 'plain' | 'good' }) {
  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 ${
        tone === 'good' ? 'border-success/40 bg-success/10 text-success' : 'border-border text-text-secondary'
      }`}
    >
      {children}
    </span>
  )
}

function PrivacyNote({ geoAvailable, geoSource }: { geoAvailable: boolean; geoSource: 'DB-IP' | 'MaxMind' | null }) {
  return (
    <section className="rounded-2xl border border-dashed border-border-strong bg-surface/40 p-5 text-xs leading-relaxed text-text-secondary">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-text-primary">Neyi saydığımız, neyi saymadığımız</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Ziyaretçi bir kimlik değil; her gün değişen, geri çözülemeyen bir değer. Aynı kişi ertesi gün yeni biri gibi sayılır.
          Çerez yok, IP adresi saklanmıyor.
        </li>
        <li>Sadece herkese açık sayfalar sayılır. Üye ve yönetim alanı hiç ölçülmez. İzlenmek istemeyenler (Do Not Track) ve botlar sayılmaz.</li>
        <li>
          Anonim ziyaretçinin adı, e-postası ya da telefonu bilinemez ve öğrenilmeye çalışılmaz. İsim yalnızca formu kendisi
          dolduranlar için görünür; onlar için ek olarak hangi bağlantıdan geldikleri ve yaklaşık şehirleri saklanır.
        </li>
        <li>
          {geoAvailable || geoSource
            ? 'Konum, sunucudaki IP-şehir dosyasından okunuyor; IP adresi hiçbir yere gönderilmiyor ve saklanmıyor.'
            : 'Konum şu an kapalı: sunucuda IP-şehir dosyası kurulu değil. Kurmak için sunucuda deploy/setup-geoip.sh çalıştırılır (docs/yayin-rehberi.md, "Ziyaretçi istatistikleri").'}
        </li>
        <li>Ölçümler 400 gün sonra silinir. Bu işleme KVKK aydınlatma metninde yer verilmesi gerekir.</li>
        {geoSource === 'DB-IP' ? (
          <li>
            <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-text-primary">
              IP Geolocation by DB-IP
            </a>{' '}
            (CC BY 4.0).
          </li>
        ) : geoSource === 'MaxMind' ? (
          <li>Bu ürün, MaxMind tarafından oluşturulan GeoLite2 verisini içerir (www.maxmind.com).</li>
        ) : null}
      </ul>
    </section>
  )
}
