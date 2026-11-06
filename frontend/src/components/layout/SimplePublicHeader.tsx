import { BrandBadge, Wordmark } from '@/components/layout/Wordmark'
import { Link } from 'react-router-dom'

/** The slim header of the public pages that are not the home page (calculators, legal texts). */
export function SimplePublicHeader() {
  return (
    <header className="safe-top safe-x w-full border-b border-border bg-canvas/90">
      <div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Ana sayfaya dön">
          <BrandBadge />
          <Wordmark />
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/" className="inline-flex min-h-10 items-center text-xs font-medium text-text-secondary transition-colors hover:text-text-primary">
            Ana sayfa
          </Link>
          <Link to="/giris" className="inline-flex min-h-10 items-center text-xs font-semibold text-text-primary transition-colors hover:text-primary">
            Giriş Yap
          </Link>
        </div>
      </div>
    </header>
  )
}
