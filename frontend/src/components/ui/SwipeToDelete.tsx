import { useRef, useState, type ReactNode } from 'react'

import { CloseIcon, TrashIcon } from '@/components/ui/icons'
import { haptic } from '@/lib/haptics'

/** Past this share of the row's width (or this many pixels), letting go deletes. */
const COMMIT_RATIO = 0.4
const COMMIT_MAX_PX = 140
/** A shorter swipe leaves the red "Sil" showing, to tap. */
const REVEAL_PX = 88

/**
 * A row that can be swiped away, as in iOS lists: drag it left and a red "Sil" shows behind it; let go past the line
 * and it slides off and the list closes up; let go short of it and "Sil" stays, to tap; a little drag springs back.
 * A vertical drag is left to the list (it scrolls). On a computer, a small × shows on hover and keyboard focus, so it
 * never depends on a gesture.
 */
export function SwipeToDelete({
  onDelete,
  label,
  children,
}: {
  onDelete: () => void
  /** What the row is, for the × button: "Bildirimi sil". */
  label: string
  children: ReactNode
}) {
  const row = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; id: number; horizontal: boolean | null; armed: boolean } | null>(null)
  const swiped = useRef(false)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const width = () => row.current?.offsetWidth ?? 320
  const commitAt = () => Math.min(COMMIT_MAX_PX, width() * COMMIT_RATIO)

  const remove = () => {
    if (leaving) return
    setDragging(false)
    setDx(-width())
    setLeaving(true)
    // Let it slide off and the row close up, then hand it over.
    window.setTimeout(onDelete, 260)
  }

  return (
    <div
      className={`group relative overflow-hidden transition-[max-height,opacity] duration-200 ${leaving ? 'max-h-0 opacity-0' : 'max-h-60'}`}
    >
      {/* Behind the row: what a swipe uncovers. */}
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={remove}
        className="absolute inset-y-0 right-0 flex items-center justify-end gap-1.5 bg-error pl-6 pr-5 text-xs font-bold uppercase tracking-wide text-white"
        style={{ width: Math.max(REVEAL_PX, -dx) }}
      >
        <TrashIcon className="h-4 w-4" />
        Sil
      </button>

      <div
        ref={row}
        className={`relative bg-[rgb(27,22,21)] ${dragging ? '' : 'transition-transform duration-300 ease-spring'} motion-reduce:transition-none`}
        style={{ transform: `translateX(${dx}px)`, touchAction: 'pan-y' }}
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' || leaving) return
          drag.current = { x: event.clientX - dx, y: event.clientY, id: event.pointerId, horizontal: null, armed: dx <= -commitAt() }
          swiped.current = false
          delete row.current?.dataset.haptic
        }}
        onPointerMove={(event) => {
          const state = drag.current
          if (!state || state.id !== event.pointerId) return
          const moveX = event.clientX - state.x
          const moveY = event.clientY - state.y
          if (state.horizontal === null) {
            if (Math.abs(moveX) < 8 && Math.abs(moveY) < 8) return
            state.horizontal = Math.abs(moveX) > Math.abs(moveY)
            if (!state.horizontal) {
              drag.current = null
              return
            }
            row.current?.setPointerCapture(event.pointerId)
            setDragging(true)
          }
          swiped.current = true
          // The release of a swipe is not a tap: no tap tick for it (lib/haptics skips data-haptic="off").
          if (row.current) row.current.dataset.haptic = 'off'
          // Only to the left; past the row's width it does not go.
          const next = Math.max(-width(), Math.min(0, moveX))
          const armed = next <= -commitAt()
          if (armed !== state.armed) {
            state.armed = armed
            haptic('select')
          }
          setDx(next)
        }}
        onPointerUp={(event) => {
          const state = drag.current
          drag.current = null
          if (!state || state.id !== event.pointerId || !state.horizontal) return
          setDragging(false)
          if (dx <= -commitAt()) remove()
          else setDx(dx <= -REVEAL_PX / 2 ? -REVEAL_PX : 0)
        }}
        onPointerCancel={() => {
          drag.current = null
          setDragging(false)
          setDx(0)
        }}
        // A swipe is not a tap: the link under the finger must not open when the row was dragged.
        onClickCapture={(event) => {
          if (swiped.current || dx !== 0) {
            event.preventDefault()
            event.stopPropagation()
            swiped.current = false
            if (dx !== 0 && !leaving) setDx(0)
          }
        }}
      >
        {children}
        <button
          type="button"
          onClick={remove}
          aria-label={label}
          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-text-muted opacity-0 transition-opacity hover:text-text-primary focus-visible:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:hidden"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
