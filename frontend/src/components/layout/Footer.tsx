import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'

import { usePublicSite } from '@/api/siteApi'
import { useStoreLinks } from '@/components/layout/AppDownload'
import { BRAND_INITIALS, BRAND_NAME } from '@/lib/brand'
import { usePricingCategory } from '@/context/PricingCategoryContext'
import { isPlainLeftClick, navigateToSection } from '@/lib/scroll'
import type { PackageCategory } from '@/types/package'

interface FooterLink {
  label: string
  href: string
  targetId: string
  /** A page of its own; when set the link goes there instead of to a section. */
  to?: string
}

const programs: (FooterLink & { category: PackageCategory })[] = [
  { label: 'Hipertrofi & Kas Kütlesi', href: '#paketler', targetId: 'paketler', category: 'KOCLUK' },
  { label: 'Yağ Yakımı & Definasyon', href: '#paketler', targetId: 'paketler', category: 'KOCLUK' },
  { label: 'Esnek Makro Beslenme', href: '#paketler-beslenme', targetId: 'paketler', category: 'BESLENME' },
  { label: 'Yarışma & Peak Week', href: '#paketler', targetId: 'paketler', category: 'KOCLUK' },
]
const platform: FooterLink[] = [
  { label: 'Nasıl Çalışır?', href: '#nasil-calisir', targetId: 'nasil-calisir' },
  { label: 'Sıkça Sorulan Sorular', href: '#sss', targetId: 'sss' },
  { label: 'Hesaplayıcılar', href: '/hesaplayicilar', targetId: '', to: '/hesaplayicilar' },
]
/** The four legal pages; the coach writes their text under Ayarlar, and an unwritten one says so. */
const legal: FooterLink[] = [
  { label: 'Kullanım Koşulları', href: '/yasal/kullanim-kosullari', targetId: '', to: '/yasal/kullanim-kosullari' },
  { label: 'KVKK & Aydınlatma Metni', href: '/yasal/kvkk', targetId: '', to: '/yasal/kvkk' },
  { label: 'Mesafeli Satış Sözleşmesi', href: '/yasal/mesafeli-satis', targetId: '', to: '/yasal/mesafeli-satis' },
  { label: 'İptal ve İade Koşulları', href: '/yasal/iade', targetId: '', to: '/yasal/iade' },
]

export function Footer() {
  const { setCategory } = usePricingCategory()
  const { data: site } = usePublicSite()
  const stores = useStoreLinks()
  // Only the links the coach has set: an empty icon that goes nowhere is worse than none.
  const socials = [
    { label: 'Instagram', href: site?.social.instagram },
    { label: 'YouTube', href: site?.social.youtube },
    { label: 'WhatsApp', href: site?.social.whatsapp },
  ].filter((link): link is { label: string; href: string } => Boolean(link.href))

  return (
    <footer className="ember-wash w-full border-t border-border bg-canvas py-16">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 border-b border-border pb-12 md:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col">
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded border border-border bg-canvas text-xs font-bold text-primary">
                {BRAND_INITIALS}
              </div>
              <span className="font-display text-sm font-bold uppercase tracking-wider text-text-primary">
                {BRAND_NAME}
              </span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-text-secondary">
              Bilimsel hipertrofi, ileri seviye biyomekanik analiz ve esnek makro mimarisiyle tasarlanmış sporcu
              koçluk platformu.
            </p>
          </div>

          <FooterColumn
            title="Programlar"
            items={programs}
            onLinkClick={(event, program) => {
              if (!isPlainLeftClick(event)) return
              event.preventDefault()
              setCategory(program.category)
              navigateToSection(program.href, program.targetId)
            }}
          />
          <FooterColumn title="Platform" items={platform} />
          <FooterColumn title="Yasal & Gizlilik" items={legal} />
        </div>

        <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-text-muted sm:flex-row">
          <span>© 2026 {BRAND_NAME}. Tüm hakları saklıdır.</span>
          <div className="flex flex-wrap items-center justify-center gap-x-6">
            {[...stores, ...socials].map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center transition-colors hover:text-text-primary"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}

function FooterColumn<T extends FooterLink>({
  title,
  items,
  onLinkClick,
}: {
  title: string
  items: T[]
  onLinkClick?: (event: MouseEvent<HTMLAnchorElement>, item: T) => void
}) {
  return (
    <div className="flex flex-col space-y-2.5">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-primary">{title}</div>
      {items.map((item) =>
        item.to ? (
          <Link
            key={item.label}
            to={item.to}
            className="inline-flex min-h-10 items-center text-xs text-text-secondary transition-colors hover:text-text-primary"
          >
            {item.label}
          </Link>
        ) : (
        <a
          key={item.label}
          href={item.href}
          onClick={(event) => {
            if (onLinkClick) {
              onLinkClick(event, item)
            } else if (isPlainLeftClick(event)) {
              event.preventDefault()
              navigateToSection(item.href, item.targetId)
            }
          }}
          className="inline-flex min-h-10 items-center text-xs text-text-secondary transition-colors hover:text-text-primary"
        >
          {item.label}
        </a>
        ),
      )}
    </div>
  )
}
