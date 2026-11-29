import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { SET_TYPES, setTypeDescription } from '@/types/training'

const TIP_WIDTH = 260
const SCREEN_MARGIN = 8
const GAP = 6

/**
 * A small "i" beside a kind of set. Pointing at it (or reaching it with the keyboard) shows what that kind of set
 * asks of the member; on a phone, where nothing is pointed at, a tap opens it and a second tap or tapping elsewhere
 * closes it.
 *
 * The bubble is drawn on its own layer over the page (a portal, fixed to the screen), not inside the row: a card or
 * table that cuts off what overflows it cannot clip it, it never pushes anything, and it does not catch the mouse,
 * so moving on to the next row's "i" closes it instead of keeping it over that row. It opens under the "i", or above
 * it when there is no room below, and is slid sideways as far as it takes to stay on the screen.
 */
export function SetTypeInfo({ type }: { type: string | undefined }) {
  const [isHovered, setHovered] = useState(false)
  const [isPinned, setPinned] = useState(false)
  // Opened by the keyboard; a tap focuses the button in some browsers and must not undo its own click.
  const [isKeyboardFocused, setKeyboardFocused] = useState(false)
  const [position, setPosition] = useState<{ left: number; top: number; width: number } | null>(null)
  const anchor = useRef<HTMLButtonElement>(null)
  const bubble = useRef<HTMLSpanElement>(null)
  const tipId = useId()
  const label = (SET_TYPES.find((entry) => entry.value === type) ?? SET_TYPES[0]).label
  const isOpen = isHovered || isPinned || isKeyboardFocused

  // Safari does not focus a tapped button, so its blur never comes: a tap anywhere else closes the bubble.
  useEffect(() => {
    if (!isPinned) {
      return
    }
    const closeOutside = (event: PointerEvent) => {
      if (!anchor.current?.contains(event.target as Node)) {
        setPinned(false)
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [isPinned])

  // Placed once it is drawn (the bubble is in the page by now, so its height decides above or below), before the
  // browser paints, and again whenever the page scrolls or resizes while it is open.
  useLayoutEffect(() => {
    if (!isOpen) {
      return
    }
    const place = () => {
      if (!anchor.current) return
      const box = anchor.current.getBoundingClientRect()
      const screenWidth = document.documentElement.clientWidth
      const screenHeight = window.innerHeight
      const width = Math.min(TIP_WIDTH, screenWidth - 2 * SCREEN_MARGIN)
      const height = bubble.current?.offsetHeight ?? 0
      const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, SCREEN_MARGIN), screenWidth - SCREEN_MARGIN - width)
      const below = box.bottom + GAP
      const fitsBelow = below + height <= screenHeight - SCREEN_MARGIN
      const top = fitsBelow || box.top - GAP - height < SCREEN_MARGIN ? below : box.top - GAP - height
      setPosition({ left, top, width })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [isOpen])

  return (
    <>
      <button
        ref={anchor}
        type="button"
        aria-label={`${label} nedir?`}
        aria-describedby={isOpen ? tipId : undefined}
        aria-expanded={isOpen}
        // Only a mouse hovers: a finger also "enters" the button, and would then keep it open after the second tap.
        onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(false)}
        onClick={() => setPinned((current) => !current)}
        onFocus={(event) => setKeyboardFocused(event.currentTarget.matches(':focus-visible'))}
        onBlur={() => {
          setPinned(false)
          setKeyboardFocused(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setPinned(false)
            setHovered(false)
            setKeyboardFocused(false)
          }
        }}
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border-strong font-serif text-xs font-bold italic text-text-secondary transition-colors hover:border-primary hover:text-primary focus-visible:border-primary focus-visible:text-primary"
      >
        i
      </button>
      {isOpen
        ? createPortal(
            <span
              ref={bubble}
              id={tipId}
              role="tooltip"
              style={{
                left: position?.left ?? 0,
                top: position?.top ?? 0,
                width: position?.width ?? TIP_WIDTH,
                visibility: position ? 'visible' : 'hidden',
              }}
              className="pointer-events-none fixed z-[80] rounded-lg border border-border bg-surface-elevated p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-text-secondary shadow-lg"
            >
              <span className="mb-1 block font-semibold text-text-primary">{label}</span>
              {setTypeDescription(type)}
            </span>,
            document.body,
          )
        : null}
    </>
  )
}
