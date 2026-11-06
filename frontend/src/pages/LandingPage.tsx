import { Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import { CartDrawer } from '@/components/cart/CartDrawer'
import { FreeAssessment } from '@/components/sections/FreeAssessment'
import { WhatsAppButton } from '@/components/layout/WhatsAppButton'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'
import { StickyStartButton } from '@/components/layout/StickyStartButton'
import { PaymentResultBanner } from '@/components/layout/PaymentResultBanner'
import { Faq } from '@/components/sections/Faq'
import { FinalCta } from '@/components/sections/FinalCta'
import { Hero } from '@/components/sections/Hero'
import { HowItWorks } from '@/components/sections/HowItWorks'
import { NaturalPromise } from '@/components/sections/NaturalPromise'
import { PersonalAttention } from '@/components/sections/PersonalAttention'
import { Pricing } from '@/components/sections/Pricing'
import { CartProvider } from '@/context/CartContext'
import { PricingCategoryProvider } from '@/context/PricingCategoryContext'
import { navLinks } from '@/data/content'
import { scrollToElementId } from '@/lib/scroll'
import { CheckoutModal, importCheckoutModal } from '@/routes/areas'
import { useCart } from '@/context/CartContext'

/** Public marketing site and checkout flow. */
export function LandingPage() {
  const { hash } = useLocation()

  // Arriving from another page with a section in the address ("/#paketler", from a button on the
  // calculators page) must land on that section; the browser only does so for a full page load.
  useEffect(() => {
    if (hash === '') {
      return
    }
    const targetId = navLinks.find((link) => link.href === hash)?.targetId ?? hash.slice(1)
    const frame = requestAnimationFrame(() => scrollToElementId(targetId))
    return () => cancelAnimationFrame(frame)
  }, [hash])

  return (
    <CartProvider>
      <PricingCategoryProvider>
        <Header />
        <PaymentResultBanner />
        <main>
          <Hero />
          <NaturalPromise />
          <PersonalAttention />
          <HowItWorks />
          <Pricing />
          <FreeAssessment />
          <Faq />
          <FinalCta />
        </main>
        <Footer />
        <WhatsAppButton />
        <StickyStartButton />
        <CartDrawer />
        <CheckoutHost />
      </PricingCategoryProvider>
    </CartProvider>
  )
}

/**
 * The payment window is its own download. It is fetched while the browser is idle after the page has settled, so by
 * the time somebody presses "Satın al" it is already here, and it is mounted the first time it opens and kept
 * (the coupon they typed stays if they close and reopen it).
 */
function CheckoutHost() {
  const { isCheckoutOpen } = useCart()
  const [opened, setOpened] = useState(false)

  useEffect(() => {
    if (isCheckoutOpen) {
      setOpened(true)
    }
  }, [isCheckoutOpen])

  useEffect(() => {
    const load = () => void importCheckoutModal().catch(() => undefined)
    if ('requestIdleCallback' in window) {
      const handle = window.requestIdleCallback(load, { timeout: 4000 })
      return () => window.cancelIdleCallback(handle)
    }
    const handle = setTimeout(load, 2500)
    return () => clearTimeout(handle)
  }, [])

  return opened || isCheckoutOpen ? (
    <Suspense fallback={null}>
      <CheckoutModal />
    </Suspense>
  ) : null
}
