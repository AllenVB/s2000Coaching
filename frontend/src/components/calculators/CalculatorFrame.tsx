import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { SimplePublicHeader } from '@/components/layout/SimplePublicHeader'
import { WhatsAppButton } from '@/components/layout/WhatsAppButton'
import { Button } from '@/components/ui/Button'

/** The calculators, for the cross-links at the bottom of each page. */
export const CALCULATOR_LINKS = [
  { to: '/hesaplayicilar', label: 'Kalori, makro ve VKİ' },
  { to: '/hesaplayicilar/1rm', label: 'Tek tekrar maksimum (1RM)' },
  { to: '/hesaplayicilar/protein', label: 'Günlük protein ihtiyacı' },
] as const

/**
 * The shared page around one calculator: heading, the calculator itself, a plain explanation of how the number is
 * reached (which is also what a person searching for it wants to read), a way to the coaching packages, and links to
 * the other calculators. Nothing typed on these pages leaves the browser.
 */
export function CalculatorFrame({
  title,
  intro,
  current,
  children,
  explanation,
}: {
  title: string
  intro: string
  current: string
  children: ReactNode
  explanation: ReactNode
}) {
  return (
    <div className="min-h-dvh">
      <SimplePublicHeader />
      <WhatsAppButton />

      <main className="mx-auto w-full max-w-[760px] px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Konum" className="mb-4 text-xs text-text-muted">
          <Link to="/hesaplayicilar" className="hover:text-text-primary">
            Hesaplayıcılar
          </Link>{' '}
          / <span className="text-text-secondary">{title}</span>
        </nav>
        <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-text-primary sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-secondary">{intro}</p>

        <div className="mt-8">{children}</div>

        <section className="mt-10 text-sm leading-relaxed text-text-secondary">{explanation}</section>

        <section className="mt-10 rounded-2xl border border-primary/40 bg-primary/5 p-6 text-center">
          <h2 className="font-display text-xl font-extrabold uppercase text-text-primary">Rakamlar bir başlangıç</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-text-secondary">
            Bunlar herkese uyan formüller. Sana özel plan, haftalık takip ve ilerlemene göre ayar için koçluk paketlerine bak.
          </p>
          <Link to="/#paketler" className="mt-5 inline-block">
            <Button type="button">Koçluğa Başla</Button>
          </Link>
        </section>

        <nav aria-label="Diğer hesaplayıcılar" className="mt-10">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">Diğer hesaplayıcılar</h2>
          <ul className="flex flex-wrap gap-2">
            {CALCULATOR_LINKS.filter((link) => link.to !== current).map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="inline-flex min-h-10 items-center rounded-full border border-border-strong bg-surface-elevated px-4 text-xs font-semibold text-text-secondary transition-colors hover:border-primary/60 hover:text-text-primary"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="mt-8 text-xs leading-relaxed text-text-muted">
          Bu sayfadaki sonuçlar genel formüllere dayanan tahminlerdir; tıbbi tavsiye değildir. Sağlık sorunun, hamileliğin ya da
          kronik bir hastalığın varsa antrenman ve beslenme değişikliklerinden önce doktoruna danış.
        </p>
      </main>
    </div>
  )
}

export function ResultCard({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface-elevated p-4">
      <dt className="text-xs font-semibold uppercase tracking-wider text-text-muted">{label}</dt>
      <dd className={`mt-1 font-display text-xl font-bold ${highlight ? 'text-primary' : 'text-text-primary'}`}>{value}</dd>
    </div>
  )
}
