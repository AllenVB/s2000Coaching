import { Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'

import { ErrorBoundary } from '@/components/layout/ErrorBoundary'
import { RouteFallback } from '@/components/layout/RouteFallback'
import { LandingPage } from '@/pages/LandingPage'
import { CalculatorsPage } from '@/pages/CalculatorsPage'
import { LegalPage } from '@/pages/LegalPage'
import { LoginPage } from '@/pages/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { AdminRoutes, MemberRoutes } from '@/routes/areas'

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/giris" element={<LoginPage />} />
          <Route path="/hesaplayicilar" element={<CalculatorsPage />} />
          <Route path="/yasal/:slug" element={<LegalPage />} />

          <Route path="/uye/*" element={<MemberRoutes />} />

          <Route path="/yonetim/*" element={<AdminRoutes />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
