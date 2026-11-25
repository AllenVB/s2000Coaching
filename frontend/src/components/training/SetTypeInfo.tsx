import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import { SET_TYPES, setTypeDescription } from '@/types/training'

const TIP_WIDTH = 240
const SCREEN_MARGIN = 8

/**
 * A small "i" beside a kind of set. Pointing at it (or reaching it with the keyboard) shows what that kind
 * of set asks of the member; on a phone, where nothing is pointed at, a tap opens it and a second tap or
 * tapping elsewhere closes it. The bubble starts under the "i" and is slid sideways as far as it takes to
 * stay on the screen, so an "i" near either edge never makes the page scroll sideways.
 */
export function SetTypeInfo({ type }: { type: string | undefined }) {
  const [isHovered, setHovered] = useState(false)
  const [isPinned, setPinned] = useState(false)
  // Opened by the keyboard; a tap focuses the button in some browsers and must not undo its own click.
  const [isKeyboardFocused, setKeyboardFocused] = useState(false)
  const [placement, setPlacement] = useState<{ left: number; width: number } | null>(null)
  const anchor = useRef<HTMLSpanElement>(null)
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

  useLayoutEffect(() => {
    if (!isOpen || !anchor.current) {
      return
    }
    const box = anchor.current.getBoundingClientRect()
    const screen = document.documentElement.clientWidth
    const width = Math.min(TIP_WIDTH, screen - 2 * SCREEN_MARGIN)
    const left = Math.min(Math.max(box.left, SCREEN_MARGIN), screen - SCREEN_MARGIN - width)
    setPlacement({ left: left - box.left, width })
  }, [isOpen])

  return (
    <span
      ref={anchor}
      className="relative inline-flex shrink-0"
      // Only a mouse hovers: a finger also "enters" the button, and would then keep it open after the second tap.
      onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && setHovered(false)}
    >
      <button
        type="button"
        aria-label={`${label} nedir?`}
        aria-describedby={isOpen ? tipId : undefined}
        aria-expanded={isOpen}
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
        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border-strong font-serif text-xs font-bold italic text-text-secondary transition-colors hover:border-primary hover:text-primary focus-visible:border-primary focus-visible:text-primary"
      >
        i
      </button>
      {isOpen ? (
        <span
          id={tipId}
          role="tooltip"
          style={{ left: placement?.left ?? 0, width: placement?.width ?? TIP_WIDTH }}
          className="absolute top-full z-30 mt-1.5 rounded-lg border border-border bg-surface-elevated p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-text-secondary shadow-lg"
        >
          <span className="mb-1 block font-semibold text-text-primary">{label}</span>
          {setTypeDescription(type)}
        </span>
      ) : null}
    </span>
  )
}
