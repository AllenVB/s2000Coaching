import { useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { MemberLogin } from '@/components/member/MemberLogin'
import { AdminAuthProvider, useAdminAuth } from '@/context/AdminAuthContext'
import { MemberAuthProvider, useMemberAuth } from '@/context/MemberAuthContext'
import { usePageMeta } from '@/lib/pageMeta'
import { preloadAreas } from '@/routes/areas'

/**
 * The one way in from the site: "Giriş Yap" for members and the coach alike (the server tells
 * them apart), or "Üye Ol". Each side keeps its own session and its own area; this page only
 * decides where the person goes once they are in. Someone already signed in is sent straight on.
 */
export function LoginPage() {
  return (
    <AdminAuthProvider>
      <MemberAuthProvider>
        <LoginScreen />
      </MemberAuthProvider>
    </AdminAuthProvider>
  )
}

function LoginScreen() {
  usePageMeta({ title: 'Giriş Yap — S2000 Coaching', noindex: true })
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { session: coachSession } = useAdminAuth()
  const { session: memberSession } = useMemberAuth()
  // The cart sends a visitor here with `?kayit=1` when they tried to pay without an account,
  // so they land on the sign-up tab rather than having to find it.
  const initialStep = searchParams.get('kayit') === '1' ? 'register' : 'login'

  // Whoever opens this page is about to enter one of the two areas, and signing in takes a moment of typing:
  // that moment is enough to fetch both, so the page after sign-in does not have to wait for its code.
  useEffect(() => {
    // Checked by presence, not assumed: Safari on the iPhone has no requestIdleCallback.
    if ('requestIdleCallback' in window) {
      const handle = window.requestIdleCallback(preloadAreas)
      return () => window.cancelIdleCallback(handle)
    }
    const handle = setTimeout(preloadAreas, 1500)
    return () => clearTimeout(handle)
  }, [])

  // A coach who signs in lands in management; a member in their own area. Both sessions can
  // exist in one browser (the coach checking how a member sees things), and management wins.
  useEffect(() => {
    if (coachSession) {
      navigate('/yonetim', { replace: true })
    } else if (memberSession) {
      navigate('/uye', { replace: true })
    }
  }, [coachSession, memberSession, navigate])

  return (
    <div className="min-h-dvh">
      <header className="w-full border-b border-border bg-canvas/90">
        <div className="mx-auto flex min-h-[72px] max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="Ana sayfaya dön">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface font-display text-sm font-black tracking-wider text-primary">
              FC
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-base font-bold uppercase tracking-wider text-text-primary">S2000</span>
              <span className="mt-0.5 text-xs font-semibold uppercase tracking-[0.22em] text-primary">Coaching</span>
            </span>
          </Link>
          <Link to="/" className="inline-flex min-h-10 items-center text-xs font-medium text-text-secondary transition-colors hover:text-text-primary">
            Siteye dön
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <MemberLogin initialStep={initialStep} />
      </main>
    </div>
  )
}
