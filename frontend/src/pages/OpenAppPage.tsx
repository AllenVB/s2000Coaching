import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useStoreLinks } from '@/components/layout/AppDownload'
import { appAddress, readAppLink } from '@/lib/appLink'
import { BRAND_NAME } from '@/lib/brand'
import { usePageMeta } from '@/lib/pageMeta'

/**
 * Where the link in a code e-mail lands: one button opens the KoçHub app with the code filled in. A mail program does
 * not open an app's own address itself, a web page's button does. The code is also shown, for typing it by hand.
 */
export function OpenAppPage() {
  usePageMeta({ title: `Uygulamada Aç — ${BRAND_NAME}`, noindex: true })
  const stores = useStoreLinks()
  const [link] = useState(() => readAppLink(window.location.hash))

  // The code should not stay in the address bar or the browser's history.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-primary">KoçHub</span>
      <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight text-text-primary">Uygulamada Aç</h1>
      <p className="mt-3 text-sm text-text-secondary">
        {link
          ? 'Düğmeye bas; uygulama kodun yazılmış olarak açılır. Uygulama bu telefonda değilse kodu elle yazabilirsin.'
          : 'Düğmeye bas; KoçHub uygulaması giriş ekranında açılır.'}
      </p>
      {link ? (
        <p className="mt-5 font-display text-3xl font-extrabold tracking-[0.3em] text-text-primary" aria-label="Onay kodu">
          {link.code}
        </p>
      ) : null}
      <a
        href={appAddress(link)}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold uppercase tracking-wide text-canvas transition-colors hover:bg-primary-hover"
      >
        KoçHub'ı aç
      </a>
      {stores.map((store) => (
        <a key={store.label} href={store.href} className="mt-4 text-sm font-semibold text-primary hover:underline">
          Uygulama yok mu? {store.label}
        </a>
      ))}
      <Link to="/giris" className="mt-4 text-sm font-semibold text-text-secondary hover:text-text-primary">
        Siteden giriş yap
      </Link>
    </main>
  )
}
