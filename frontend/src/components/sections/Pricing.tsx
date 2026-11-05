import { usePackages } from '@/api/packagesApi'
import { SectionHeading } from '@/components/ui/SectionHeading'
import { ChatIcon, ClockIcon, CreditCardIcon, UsersIcon } from '@/components/ui/icons'
import { usePaymentCopy } from '@/hooks/usePaymentCopy'
import { usePricingCategory } from '@/context/PricingCategoryContext'
import { setSectionHash } from '@/lib/scroll'
import type { PackageCategory } from '@/types/package'

import { PricingCard } from './PricingCard'

const badgeIcons = { credit_card: CreditCardIcon, schedule: ClockIcon }

export function Pricing() {
  const { category, setCategory } = usePricingCategory()
  const { data: packages, isLoading, isError } = usePackages()
  const payment = usePaymentCopy()
  const trustBadges = [
    { icon: 'credit_card', title: payment.title, caption: payment.caption },
    { icon: 'schedule', title: '48 Saatte Hazır', caption: 'Form doldurduktan sonra programın teslim edilir' },
  ]

  const filtered = packages?.filter((pkg) => pkg.category === category) ?? []

  const selectCategory = (next: PackageCategory) => {
    setCategory(next)
    setSectionHash(next === 'BESLENME' ? '#paketler-beslenme' : '#paketler')
  }

  return (
    <section id="paketler" className="scroll-mt-24 border-b border-border py-14 sm:py-20">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-12">
          <SectionHeading
            eyebrow="Planlar & Fiyatlandırma"
            title="Hedefine Uygun Dönüşüm Paketini Seç"
            description="Hem antrenman hem beslenmeyi kapsayan tam koçluk protokolleri veya bağımsız beslenme danışmanlığı."
          />

          <div className="mt-8 flex justify-center">
            <div className="inline-flex items-center gap-1 rounded-xl bg-surface p-1.5">
              <button
                type="button"
                onClick={() => selectCategory('KOCLUK')}
                className={`flex min-h-11 items-center justify-center rounded-lg px-6 text-xs font-semibold uppercase tracking-wider transition-all ${
                  category === 'KOCLUK' ? 'bg-primary text-canvas' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Online Koçluk
              </button>
              <button
                type="button"
                onClick={() => selectCategory('BESLENME')}
                className={`flex min-h-11 items-center justify-center rounded-lg px-6 text-xs font-semibold uppercase tracking-wider transition-all ${
                  category === 'BESLENME' ? 'bg-primary text-canvas' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Beslenme
              </button>
            </div>
          </div>
        </div>

        {category === 'KOCLUK' ? (
          <div className="mb-8 flex flex-col items-center justify-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 px-5 py-4 text-center sm:flex-row sm:gap-10">
            <span className="flex items-center gap-2.5 text-sm font-semibold text-text-primary">
              <ChatIcon className="h-5 w-5 shrink-0 text-primary" />
              3 ve 6 aylık paketlerde sınırsız WhatsApp desteği
            </span>
            <span className="flex items-center gap-2.5 text-sm font-semibold text-text-primary">
              <UsersIcon className="h-5 w-5 shrink-0 text-primary" />
              Her ay koçunla birebir görüşme
            </span>
          </div>
        ) : null}

        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-96 animate-pulse rounded-2xl border border-border bg-surface" />
            ))}
          </div>
        ) : null}

        {isError ? (
          <p className="text-center text-sm text-error">
            Paketler yüklenemedi. Backend servisinin çalıştığından emin ol.
          </p>
        ) : null}

        {!isLoading && !isError ? (
          // On a phone the cards sit side by side and swipe, the next one peeking in from the right; stacked they were
          // several screens of the same shape. From the small breakpoint up they are the grid they always were.
          <div className="-mx-4 flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
            {filtered.map((pkg) => (
              <div key={pkg.id} className="flex w-[84%] shrink-0 snap-center flex-col [&>*]:flex-1 sm:w-auto sm:shrink">
                <PricingCard pkg={pkg} />
              </div>
            ))}
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-around gap-6 rounded-2xl bg-surface/50 p-5 sm:mt-12 sm:p-6">
          {trustBadges.map((badge) => {
            const Icon = badgeIcons[badge.icon as keyof typeof badgeIcons]
            return (
              <div key={badge.title} className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase text-text-primary">{badge.title}</p>
                  <p className="text-xs text-text-secondary">{badge.caption}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
