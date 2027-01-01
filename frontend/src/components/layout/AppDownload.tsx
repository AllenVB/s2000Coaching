import { usePublicSite } from '@/api/siteApi'
import { isNativeApp } from '@/lib/native'

/** The stores the app can be downloaded from, in order; empty until the coach has added a link. */
export function useStoreLinks(): { label: string; href: string }[] {
  const { data: site } = usePublicSite()
  return [
    { label: "App Store'dan indir", href: site?.app?.ios },
    { label: "Google Play'den indir", href: site?.app?.android },
  ].filter((link): link is { label: string; href: string } => Boolean(link.href))
}

function StoreButtons({ links }: { links: { label: string; href: string }[] }) {
  return links.map((link) => (
    <a
      key={link.label}
      href={link.href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center justify-center rounded-full border border-primary/50 bg-primary/10 px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary/20"
    >
      {link.label}
    </a>
  ))
}

/** Under the home page's main buttons: one line and the stores. Nothing while the app is in no store. */
export function AppDownloadLine() {
  const links = useStoreLinks()
  if (links.length === 0) {
    return null
  }
  return (
    <div className="mb-10 flex flex-wrap items-center gap-3">
      <span className="text-sm text-text-secondary">
        <strong className="text-text-primary">KoçHub</strong> uygulaması cebinde:
      </span>
      <StoreButtons links={links} />
    </div>
  )
}

/** The first thing a member sees after signing up (and on their home page later): the app is where the day's work is. */
export function AppDownloadCard() {
  const links = useStoreLinks()
  if (links.length === 0 || isNativeApp()) {
    return null
  }
  return (
    <section aria-label="Uygulamayı indir" className="mb-4 rounded-2xl border border-primary/40 bg-surface p-5">
      <h2 className="text-sm font-bold text-text-primary">Uygulamayı indir</h2>
      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        Setlerini salonda KoçHub'dan kaydet: dinlenme sayacı, 3D kas haritası ve koçundan bildirimler. Aynı hesapla giriş yaparsın.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <StoreButtons links={links} />
      </div>
    </section>
  )
}
