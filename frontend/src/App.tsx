import { Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'

import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { RouteFallback } from '@/components/layout/RouteFallback'
import { LandingPage } from '@/pages/LandingPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { trackEvent, trackPageView } from '@/lib/analytics'
import { AdminRoutes, CalculatorsPage, LegalPage, LoginPage, MemberRoutes, OneRepMaxPage, ProteinPage } from '@/routes/areas'

/**
 * Counts the public pages, and the moment the packages come into view (the first step towards buying). Renders
 * nothing; see lib/analytics.ts for what is and is not collected.
 */
function VisitCounter() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    trackPageView(pathname, search)
  }, [pathname, search])

  useEffect(() => {
    if (pathname !== '/' || !('IntersectionObserver' in window)) {
      return
    }
    const target = document.getElementById('paketler')
    if (!target) {
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          trackEvent('PACKAGES_VIEW')
          observer.disconnect()
        }
      },
      { threshold: 0.25 },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [pathname])

  return null
}

export default function App() {
  return (
    <ErrorBoundary>
      <VisitCounter />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/giris" element={<LoginPage />} />
          <Route path="/hesaplayicilar" element={<CalculatorsPage />} />
          <Route path="/hesaplayicilar/1rm" element={<OneRepMaxPage />} />
          <Route path="/hesaplayicilar/protein" element={<ProteinPage />} />
          <Route path="/yasal/:slug" element={<LegalPage />} />

          <Route path="/uye/*" element={<MemberRoutes />} />

          <Route path="/yonetim/*" element={<AdminRoutes />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
