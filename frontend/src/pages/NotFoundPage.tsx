import { Link } from 'react-router-dom'

import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'

export function NotFoundPage() {
  // The server answers an unknown address with the app (200), so the page itself has to say it is not a real one.
  usePageMeta({ title: `Sayfa Bulunamadı — ${BRAND_NAME}`, noindex: true })
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-primary">404</span>
      <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight text-text-primary">
        Sayfa Bulunamadı
      </h1>
      <p className="mt-3 text-sm text-text-secondary">
        Aradığın sayfa taşınmış veya hiç var olmamış olabilir.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold uppercase tracking-wide text-canvas transition-colors hover:bg-primary-hover"
      >
        Ana Sayfaya Dön
      </Link>
    </main>
  )
}
