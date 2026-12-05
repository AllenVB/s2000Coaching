import { useEffect, useRef, useState, type ReactNode } from 'react'

import { COMMIT_RATIO, EDGE_RESISTANCE, FLICK_PX_PER_MS, HORIZONTAL_BIAS, LOCK_PX, ownsHorizontalGesture, TURN_EVENT } from '@/components/ui/swipe'
import { haptic } from '@/lib/haptics'

/**
 * The content under a {@link SectionTabs}, paged the way well-known apps page: on a phone the content follows the finger
 * sideways, and letting go past the middle (or with a quick flick) turns to the neighbouring tab while a short drag
 * springs back. The first few pixels decide the direction: a drag that starts up or down is a scroll and the content
 * does not move sideways at all, so the screen only ever moves the way it is dragged. A drag that starts in a field, a
 * slider, a drag handle or a sideways-scrolling table is left to that. Inside the member area's screen swiping, a drag
 * past the first or last tab is not held back here: it goes on to the neighbouring screen, as in Instagram.
 */
export function TabPanel<T extends string>({
  tabs,
  value,
  onChange,
  children,
}: {
  tabs: readonly { value: T }[]
  value: T
  onChange: (next: T) => void
  children: ReactNode
}) {
  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === value),
  )
  // Which way the new tab came from, worked out when the index changes (React's pattern for "compared with the last
  // render": state set during render, not a ref read during it).
  const [shown, setShown] = useState<{ index: number; direction: 'fade' | 'right' | 'left' }>({ index, direction: 'fade' })
  if (shown.index !== index) {
    setShown({ index, direction: index > shown.index ? 'right' : 'left' })
  }
  const direction = shown.index === index ? shown.direction : index > shown.index ? 'right' : 'left'

  const panel = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ id: number; x: number; y: number; at: number; horizontal: boolean | null } | null>(null)
  const dragged = useRef(false)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)

  const width = () => panel.current?.offsetWidth ?? 360

  const turn = (step: number) => {
    const next = tabs[index + step]
    if (!next) return
    haptic('select')
    // Slide the page out the way the finger was going; the new one comes in from the other side (tab-from-*).
    setDx(-step * width())
    window.setTimeout(() => {
      setDx(0)
      onChange(next.value)
    }, 180)
  }

  // A swipe on the page above the tabs (its heading, the tab switcher) is passed down by the screen swiping.
  const turnRef = useRef(turn)
  useEffect(() => {
    turnRef.current = turn
  })
  useEffect(() => {
    const node = panel.current
    if (!node) return
    const onTurn = (event: Event) => turnRef.current((event as CustomEvent<number>).detail)
    node.addEventListener(TURN_EVENT, onTurn)
    return () => node.removeEventListener(TURN_EVENT, onTurn)
  }, [])

  return (
    <div
      ref={panel}
      data-tab-panel=""
      data-has-prev={index > 0 ? '' : undefined}
      data-has-next={index < tabs.length - 1 ? '' : undefined}
      className="overflow-x-clip"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' || !panel.current || ownsHorizontalGesture(event.target, panel.current)) return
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
            // A scroll: the page stays put sideways for the whole of this touch.
            gesture.current = null
            return
          }
          const towardsNeighbour = moveX < 0 ? index < tabs.length - 1 : index > 0
          if (!towardsNeighbour && panel.current?.closest('[data-screen-swiper]')) {
            // Past the last (or before the first) tab: the screen around this one takes the drag.
            gesture.current = null
            return
          }
          panel.current?.setPointerCapture(event.pointerId)
          setDragging(true)
        }
        dragged.current = true
        const hasNeighbour = moveX < 0 ? index < tabs.length - 1 : index > 0
        setDx(hasNeighbour ? moveX : moveX * EDGE_RESISTANCE)
      }}
      onPointerUp={(event) => {
        const g = gesture.current
        gesture.current = null
        if (!g || g.id !== event.pointerId || !g.horizontal) return
        setDragging(false)
        const moved = event.clientX - g.x
        const speed = Math.abs(moved) / Math.max(1, Date.now() - g.at)
        const step = moved < 0 ? 1 : -1
        const hasNeighbour = Boolean(tabs[index + step])
        if (hasNeighbour && (Math.abs(moved) > width() * COMMIT_RATIO || (speed > FLICK_PX_PER_MS && Math.abs(moved) > 40))) {
          turn(step)
        } else {
          setDx(0)
        }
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
        <div
          key={value}
          role="tabpanel"
          className={direction === 'right' ? 'tab-from-right' : direction === 'left' ? 'tab-from-left' : 'tab-fade'}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
