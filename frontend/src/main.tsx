import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

// The two typefaces are served from this site (hashed, cached for a year), not from Google: one fewer origin to
// connect to, and no render-blocking stylesheet from elsewhere. Only the Latin and Latin-extended files (Turkish
// needs the latter: ğ, ş, İ) are downloaded; the browser fetches the others only if a page uses their characters.
import '@fontsource-variable/bricolage-grotesque/opsz.css'
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import App from './App.tsx'
import { haptic, installTapHaptics, touchedRecently } from './lib/haptics'
import { isNativeApp } from './lib/native'
import './index.css'

// Every save the member or coach started with a finger answers with a soft "done" or "did not work" under it; a
// mutation can opt out with `meta: { haptic: false }`. Saves the pages make on their own (no recent touch) stay silent.
const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      if (mutation.meta?.haptic !== false && touchedRecently()) haptic('success')
    },
    onError: (_error, _variables, _context, mutation) => {
      if (mutation.meta?.haptic !== false && touchedRecently()) haptic('error')
    },
  }),
})

// A light tick under the finger for every tap on something tappable (see lib/haptics.ts).
installTapHaptics()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

// Lets the member area open without a connection. Production only: in development a cached
// shell would keep serving old code while the files are being edited. Not in the iOS app: its pages are inside the
// app already, and Apple, not a service worker, delivers its notifications.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !isNativeApp()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Not fatal: the app simply needs a connection, as it did before.
    })
  })
}
