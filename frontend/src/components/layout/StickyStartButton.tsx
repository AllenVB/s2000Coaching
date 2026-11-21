import { useEffect, useState } from 'react'

import { navigateToSection } from '@/lib/scroll'

/**
 * On a phone the landing page is a long scroll, and the one thing it is for ("pick a package") sits near the
 * bottom. This pill stays in reach on the left, beside the WhatsApp bubble on the right. It stays out of the way
 * while the first screen is showing and once the packages themselves are on screen. Phones only.
 */
export function StickyStartButton() {
  const [pastFirstScreen, setPastFirstScreen] = useState(false)
  const [packagesInView, setPackagesInView] = useState(false)

  useEffect(() => {
    const onScroll = () => setPastFirstScreen(window.scrollY > window.innerHeight * 0.7)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    const target = document.getElementById('paketler')
    const observer = target ? new IntersectionObserver(([entry]) => setPackagesInView(entry.isIntersecting)) : null
    if (target) {
      observer?.observe(target)
    }

    return () => {
      window.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [])

  const visible = pastFirstScreen && !packagesInView

  return (
    <button
      type="button"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      onClick={() => navigateToSection('#paketler', 'paketler')}
      className={`fixed bottom-[max(1.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] left-[max(1rem,var(--safe-area-inset-left,env(safe-area-inset-left)))] z-30 min-h-12 rounded-full bg-primary px-6 text-sm font-bold uppercase tracking-wide text-canvas shadow-[0_12px_30px_-10px_rgba(255,107,44,0.8)] transition-all duration-200 hover:bg-primary-hover sm:hidden ${
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      Başla
    </button>
  )
}
