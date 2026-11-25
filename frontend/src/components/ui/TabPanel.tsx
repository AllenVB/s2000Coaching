import { useRef, useState, type ReactNode } from 'react'

import { haptic } from '@/lib/haptics'

/** How far, and how clearly sideways, a finger has to travel for a swipe to change the tab. */
const MIN_DISTANCE = 64
const MAX_DURATION_MS = 700

/** Whether the touch began somewhere that already uses sideways movement: a field, a slider, a table that scrolls. */
function ownsHorizontalGesture(target: EventTarget | null, panel: HTMLElement): boolean {
  for (let node = target instanceof Element ? target : null; node && node !== panel; node = node.parentElement) {
    if (node.matches('input, textarea, select, [contenteditable="true"], [data-no-swipe], [role="slider"], [aria-roledescription="sortable"]')) return true
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth) return true
  }
  return false
}

/**
 * The content under a {@link SectionTabs}: it slides in from the side its tab is on, and on a phone a sideways swipe
 * moves to the neighbouring tab, as the pages of an iOS app do — so a thumb can go through Antrenman, Beslenme and
 * Kardiyo without reaching up to the tabs. A swipe that starts in a field, a slider or a sideways-scrolling table is
 * left to that, and a mostly vertical drag is just a scroll.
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
  const start = useRef<{ x: number; y: number; at: number } | null>(null)
  const panel = useRef<HTMLDivElement>(null)

  const go = (step: number) => {
    const next = tabs[index + step]
    if (!next) return
    haptic('select')
    onChange(next.value)
  }

  return (
    <div
      ref={panel}
      onTouchStart={(event) => {
        const touch = event.touches[0]
        start.current =
          event.touches.length === 1 && panel.current && !ownsHorizontalGesture(event.target, panel.current)
            ? { x: touch.clientX, y: touch.clientY, at: Date.now() }
            : null
      }}
      onTouchEnd={(event) => {
        const from = start.current
        start.current = null
        const touch = event.changedTouches[0]
        if (!from || !touch) return
        const dx = touch.clientX - from.x
        const dy = touch.clientY - from.y
        if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - from.at > MAX_DURATION_MS) return
        go(dx < 0 ? 1 : -1)
      }}
    >
      <div
        key={value}
        role="tabpanel"
        className={direction === 'right' ? 'tab-from-right' : direction === 'left' ? 'tab-from-left' : 'tab-fade'}
      >
        {children}
      </div>
    </div>
  )
}
