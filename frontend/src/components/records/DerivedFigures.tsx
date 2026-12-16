import { derive } from '@/lib/bodyMetrics'
import type { MemberGender } from '@/types/member'
import type { MonthlyRecord } from '@/types/monthlyRecord'

/** "23,0": a fixed number of decimals, with the Turkish comma. */
function decimal(value: number, digits: number): string {
  return value.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/**
 * What follows from a month's figures, worked out on the spot: BMI, body fat, lean mass, FFMI and
 * shoulder-to-waist. Body fat is a tape-measure ESTIMATE (US Navy method) and so is everything built on
 * it; the block says so rather than presenting estimates as measurements.
 */
export function DerivedFigures({
  figures,
  gender,
  profileHeightCm,
}: {
  figures: Omit<MonthlyRecord, 'id' | 'period' | 'recordedOn' | 'updatedAt'>
  gender: MemberGender | null
  profileHeightCm: number | null
}) {
  const d = derive({ id: '', period: '', recordedOn: '', updatedAt: '', ...figures }, gender, profileHeightCm)
  const rows: [string, string | null][] = [
    ['VKİ', d.bmi !== null ? decimal(d.bmi, 1) : null],
    ['Yağ oranı (tahmin)', d.bodyFatPercent !== null ? `%${decimal(d.bodyFatPercent, 1)}` : null],
    ['Yağsız kütle oranı', d.leanMassPercent !== null ? `%${decimal(d.leanMassPercent, 1)}` : null],
    ['Yağsız kütle', d.leanMassKg !== null ? `${decimal(d.leanMassKg, 1)} kg` : null],
    ['FFMI', d.ffmi !== null ? decimal(d.ffmi, 1) : null],
    ['Omuz / bel oranı', d.shoulderWaistRatio !== null ? decimal(d.shoulderWaistRatio, 2) : null],
  ]

  return (
    <div className="mt-4 rounded-xl border border-border bg-surface-elevated p-4" aria-live="polite">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-text-secondary">
        Otomatik hesaplanan değerler
      </h3>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-text-muted">{label}</dt>
            <dd className="text-sm font-semibold text-text-primary">{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-text-muted">
        Yağ oranı boy, boyun ve bel (kadınlarda kalça) ölçünden tahmin edilir; yağsız kütle ve FFMI buna dayanır.
        Ölçüm cihazı değildir, birkaç puan sapabilir. Eksik ölçü varsa ilgili değer “—” görünür.
      </p>
    </div>
  )
}
