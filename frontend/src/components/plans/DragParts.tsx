import { DragOverlay, type DraggableAttributes, type DraggableSyntheticListeners } from '@dnd-kit/core'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { GripIcon } from '@/components/ui/icons'

/**
 * The copy that follows the pointer. It is drawn on the page's body: a moving ancestor (the page's fade-in) would
 * otherwise become its frame, and it would float a couple of rows away from the pointer, and from where the keyboard
 * puts it.
 */
export function PlanDragOverlay({ children }: { children: ReactNode }) {
  return createPortal(<DragOverlay dropAnimation={null}>{children}</DragOverlay>, document.body)
}

export function DragHandle({
  label,
  attributes,
  listeners,
  setActivatorNodeRef,
}: {
  label: string
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  setActivatorNodeRef: (element: HTMLElement | null) => void
}) {
  return (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={label}
      title="Sürükle"
      className="flex h-11 w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-white/5 hover:text-text-primary active:cursor-grabbing"
    >
      <GripIcon className="h-5 w-5" />
    </button>
  )
}
