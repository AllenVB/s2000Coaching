import { useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { EDGE_RESISTANCE, HORIZONTAL_BIAS, LOCK_PX, ownsHorizontalGesture, TURN_EVENT } from '@/components/ui/swipe'
import { haptic } from '@/lib/haptics'
import { releaseStep, screenIndex } from '@/lib/screenSwipe'

/** A touch this close to the side of the screen is the phone's own back gesture, not ours. */
const SYSTEM_EDGE_PX = 24

/**
 * The member area's screens, paged sideways on a phone as in Instagram: drag left or right and the screen follows the
 * finger, letting go past a third (or with a flick) opens the neighbouring screen of the tab bar, a short drag springs
 * back. A page with tabs of its own (Planlarım, Ölçümlerim, Mesajlar) turns those first, wherever on the page the drag
 * starts; only past its last tab does the drag move on to the next screen. Vertical scrolling, fields, sliders and sideways-scrolling tables keep their own touch,
 * sub-pages (a workout day) do not swipe, and a mouse never does.
 */
export function ScreenSwiper({ paths, children }: { paths: readonly string[]; children: ReactNode }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const index = screenIndex(paths, pathname)

  // Which side the new screen comes in from: by its place in the tab bar, whether it was swiped to or tapped.
  const [shown, setShown] = useState<{ path: string; index: number; enter: string }>({ path: pathname, index, enter: 'route-fade' })
  if (shown.path !== pathname) {
    const enter = index >= 0 && shown.index >= 0 ? (index > shown.index ? 'tab-from-right' : 'tab-from-left') : 'route-fade'
    setShown({ path: pathname, index, enter })
  }

  const root = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ id: number; x: number; y: number; at: number; horizontal: boolean | null; tabs?: Element } | null>(null)
  const dragged = useRef(false)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const width = () => root.current?.offsetWidth ?? 360
  const hasPrev = index > 0
  const hasNext = index >= 0 && index < paths.length - 1

  const turn = (step: 1 | -1) => {
    const next = paths[index + step]
    if (!next) return
    haptic('select')
    setDx(-step * width())
    window.setTimeout(() => {
      setDx(0)
      navigate(next)
      window.scrollTo({ top: 0 })
    }, 180)
  }

  return (
    <div
      ref={root}
      data-screen-swiper=""
      className="overflow-x-clip"
      style={index >= 0 ? { touchAction: 'pan-y' } : undefined}
      onPointerDown={(event) => {
        if (index < 0 || event.pointerType === 'mouse' || !root.current) return
        if (event.clientX < SYSTEM_EDGE_PX || event.clientX > window.innerWidth - SYSTEM_EDGE_PX) return
        if (ownsHorizontalGesture(event.target, root.current)) return
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: Date.now(), horizontal: null }
        dragged.current = false
      }}
      onPointerMove={(event) => {
        const g = gesture.current
        if (!g || g.id !== event.pointerId) return
        const moveX = event.clientX - g.x
        const moveY = event.clientY - g.y
        if (g.horizontal === null) {
          if (Math.abs(moveX) < LOCK_PX && Math.abs(moveY) < LOCK_PX) return
          g.horizontal = Math.abs(moveX) > Math.abs(moveY) * HORIZONTAL_BIAS
          if (!g.horizontal) {
            gesture.current = null
            return
          }
          // A page's own tabs turn first: a drag towards a tab it still has is that panel's, not ours. Started inside
          // the panel, the panel follows the finger itself; started above it (the heading), the turn is passed down.
          const towardsAttr = moveX < 0 ? 'data-has-next' : 'data-has-prev'
          const inside = event.target instanceof Element ? event.target.closest('[data-tab-panel]') : null
          if (inside?.hasAttribute(towardsAttr)) {
            gesture.current = null
            return
          }
          const pageTabs = inside ? null : root.current?.querySelector('[data-tab-panel]')
          if (pageTabs?.hasAttribute(towardsAttr)) {
            g.tabs = pageTabs
            dragged.current = true
            return
          }
          root.current?.setPointerCapture(event.pointerId)
          setDragging(true)
        }
        if (g.tabs) return
        dragged.current = true
        const towards = moveX < 0 ? hasNext : hasPrev
        setDx(towards ? moveX : moveX * EDGE_RESISTANCE)
      }}
      onPointerUp={(event) => {
        const g = gesture.current
        gesture.current = null
        if (!g || g.id !== event.pointerId || !g.horizontal) return
        if (g.tabs) {
          const step = releaseStep(event.clientX - g.x, Date.now() - g.at, width(), true, true)
          if (step !== 0) g.tabs.dispatchEvent(new CustomEvent(TURN_EVENT, { detail: step }))
          return
        }
        setDragging(false)
        const step = releaseStep(event.clientX - g.x, Date.now() - g.at, width(), hasPrev, hasNext)
        if (step === 0) setDx(0)
        else turn(step)
      }}
      onPointerCancel={() => {
        gesture.current = null
        setDragging(false)
        setDx(0)
      }}
      // A drag is not a tap: what was under the finger must not open.
      onClickCapture={(event) => {
        if (dragged.current) {
          event.preventDefault()
          event.stopPropagation()
          dragged.current = false
        }
      }}
    >
      <div
        className={`${dragging ? '' : 'transition-transform duration-300 ease-spring'} motion-reduce:transition-none`}
        style={dx !== 0 || dragging ? { transform: `translateX(${dx}px)` } : undefined}
      >
        <div key={pathname} className={shown.path === pathname ? shown.enter : 'route-fade'}>
          {children}
        </div>
      </div>
    </div>
  )
}
