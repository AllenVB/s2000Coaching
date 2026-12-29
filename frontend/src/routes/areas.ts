import { lazy } from 'react'

/**
 * The member area and the management area are separate downloads. Each is fetched when somebody first goes
 * there, so a visitor to the landing page does not pay for 40 pages of code they will never open.
 */
const importMemberRoutes = () => import('@/routes/MemberRoutes')
const importAdminRoutes = () => import('@/routes/AdminRoutes')
const importLoginPage = () => import('@/pages/LoginPage')
const importCalculatorsPage = () => import('@/pages/CalculatorsPage')
const importLegalPage = () => import('@/pages/LegalPage')
const importOpenAppPage = () => import('@/pages/OpenAppPage')
const importOneRepMaxPage = () => import('@/pages/calculators/OneRepMaxPage')
const importProteinPage = () => import('@/pages/calculators/ProteinPage')
/** The payment window: only wanted once somebody presses "Satın al", so the landing page does not carry it. */
export const importCheckoutModal = () => import('@/components/cart/CheckoutModal')

const RELOAD_KEY = 's2000.staleChunkReload'

/**
 * A download that fails because the file is gone. Every deploy renames these files, so a tab that was opened
 * before one asks the server for a name it no longer has. Reloading once fetches the new page, which knows the
 * new names. It is once and no more: the flag stops a server that really is down from reloading forever, and a
 * second failure is left to the error screen.
 */
export function reloadOnceIfStale<T>(load: () => Promise<T>): () => Promise<T> {
  return () =>
    load().then(
      (module) => {
        try {
          sessionStorage.removeItem(RELOAD_KEY)
        } catch {
          // Storage can be unavailable (private windows); the flag is only a guard.
        }
        return module
      },
      (error: unknown) => {
        try {
          if (sessionStorage.getItem(RELOAD_KEY) !== '1') {
            sessionStorage.setItem(RELOAD_KEY, '1')
            window.location.reload()
            // The page is going away: this promise never settles, so nothing renders a half-state meanwhile.
            return new Promise<T>(() => undefined)
          }
        } catch {
          // No storage to keep the flag in: do not risk a reload loop; fall through to the error.
        }
        throw error
      },
    )
}

export const MemberRoutes = lazy(reloadOnceIfStale(importMemberRoutes))
export const AdminRoutes = lazy(reloadOnceIfStale(importAdminRoutes))
export const LoginPage = lazy(reloadOnceIfStale(() => importLoginPage().then((m) => ({ default: m.LoginPage }))))
export const CalculatorsPage = lazy(
  reloadOnceIfStale(() => importCalculatorsPage().then((m) => ({ default: m.CalculatorsPage }))),
)
export const OneRepMaxPage = lazy(
  reloadOnceIfStale(() => importOneRepMaxPage().then((m) => ({ default: m.OneRepMaxPage }))),
)
export const OpenAppPage = lazy(reloadOnceIfStale(() => importOpenAppPage().then((m) => ({ default: m.OpenAppPage }))))
export const ProteinPage = lazy(reloadOnceIfStale(() => importProteinPage().then((m) => ({ default: m.ProteinPage }))))
export const LegalPage = lazy(reloadOnceIfStale(() => importLegalPage().then((m) => ({ default: m.LegalPage }))))
export const CheckoutModal = lazy(
  reloadOnceIfStale(() => importCheckoutModal().then((m) => ({ default: m.CheckoutModal }))),
)

/**
 * Starts both downloads without waiting, so that the real navigation finds them already here: on a hover over
 * "Giriş Yap", and when the sign-in page is idle. It uses the plain imports, not the reloading ones: a preload
 * that fails (offline, say) is nothing to react to, and must never reload a page nobody asked to reload.
 */
export function preloadAreas(): void {
  void importLoginPage().catch(() => undefined)
  void importMemberRoutes().catch(() => undefined)
  void importAdminRoutes().catch(() => undefined)
}
