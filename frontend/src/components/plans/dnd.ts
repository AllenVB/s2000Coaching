import {
  closestCenter,
  closestCorners,
  getFirstCollision,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragOverEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'

import { useRef, type Dispatch, type SetStateAction } from 'react'

import { columnOf, moveItem, type Board } from '@/components/plans/boardLayout'

/*
 * Every plan editor drags two kinds of thing in one area: columns (days, meals), whose sortable data says
 * `kind: 'column'`, and items (exercises, foods), `kind: 'item'`. An item list is a SortableContext whose id is its
 * column's id, so an item knows its column from `sortable.containerId`. A column says `closed: true` when it shows no
 * items (empty or folded); only then does an item land on the column itself.
 */

interface Entry {
  id: string | number
  data: { current?: Record<string, unknown> | null }
}

const kindOf = (entry: Entry) => entry.data.current?.kind
const columnIdOf = (entry: Entry) => (entry.data.current?.sortable as { containerId?: unknown } | undefined)?.containerId

/**
 * Dragging starts only from the handle. A pointer has to move a few pixels first, so a tap on the handle is still a
 * tap; on a phone the handle alone opts out of scrolling (touch-action: none), so the page scrolls everywhere else.
 * The keyboard works too: focus a handle, Space to pick up, arrows to move, Space to drop, Escape to cancel.
 */
export function usePlanSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    // The page scrolls smoothly; a held row must not: a key pressed while the page was still gliding was lost.
    useSensor(KeyboardSensor, { coordinateGetter: planKeyboardCoordinates, scrollBehavior: 'instant' }),
  )
}

/**
 * The id a held item should move to while it is still held, or null. Only a pointer drag moves live, and only into a
 * column that shows its rows: the keyboard's own coordinates would no longer match the page after such a move, and a
 * row moved into a folded day would vanish from under the pointer. Either way the move is made on drop.
 */
export function liveOverId(event: DragOverEvent): string | null {
  const { active, over, activatorEvent } = event
  if (!over || kindOf(active) !== 'item' || activatorEvent instanceof KeyboardEvent) {
    return null
  }
  return kindOf(over) === 'column' && over.data.current?.closed === true ? null : String(over.id)
}

/**
 * The onDragOver of an editor: a held item moves live into the column under the pointer (see {@link liveOverId}).
 * A move shifts the page, and at the edge between two columns, or while the page scrolls itself, that shift could put
 * the pointer straight back over the column the item had just left — back and forth on every frame, until React gave
 * up. So for a moment after a move the item does not go back where it came from; the drop still lands where it is let go.
 */
export function useLiveDragOver(board: Board, setBoard: Dispatch<SetStateAction<Board>>) {
  const lastMove = useRef<{ left: string; at: number } | null>(null)
  return (event: DragOverEvent) => {
    const overId = liveOverId(event)
    const activeId = String(event.active.id)
    const from = columnOf(board, activeId)
    const to = overId ? columnOf(board, overId) : undefined
    if (!overId || !from || !to || from.id === to.id) {
      return
    }
    const now = performance.now()
    if (lastMove.current && lastMove.current.left === to.id && now - lastMove.current.at < 300) {
      return
    }
    lastMove.current = { left: from.id, at: now }
    setBoard(moveItem(board, activeId, overId))
  }
}

/**
 * Up and Down move the held thing one place: a day among days; an exercise among exercises — across days too — and
 * onto a day that shows none. The held row is put on the target's top-left corner, which {@link columnsAndItems} reads
 * as the pointer. (The stock getter also weighs columns while an item is held, and with rows and days of very
 * different heights it skipped places.)
 */
export const planKeyboardCoordinates: KeyboardCoordinateGetter = (event, { context }) => {
  if (event.code !== KeyboardCode.Down && event.code !== KeyboardCode.Up) {
    return undefined
  }
  event.preventDefault()
  const { active, collisionRect, droppableRects, droppableContainers } = context
  if (!active || !collisionRect) {
    return undefined
  }
  const holdingColumn = kindOf(active) === 'column'
  const down = event.code === KeyboardCode.Down
  const candidates = droppableContainers.getEnabled().filter((entry) => {
    const rect = droppableRects.get(entry.id)
    if (!rect) {
      return false
    }
    const kind = kindOf(entry)
    const fits = holdingColumn ? kind === 'column' : kind === 'item' || (kind === 'column' && entry.data.current?.closed === true)
    // A pixel of slack, so the held row's own place never counts as the next one.
    return fits && (down ? rect.top > collisionRect.top + 1 : rect.top < collisionRect.top - 1)
  })
  const target = getFirstCollision(
    closestCorners({ active, collisionRect, droppableRects, droppableContainers: candidates, pointerCoordinates: null }),
    'id',
  )
  const rect = target != null ? droppableRects.get(target) : undefined
  return rect ? { x: rect.left, y: rect.top } : undefined
}

/**
 * Where the held thing would land, judged at the pointer (for the keyboard, at the held row's top-left corner, where
 * the getter above puts it). A column lands on the column under that point. An item lands on the item under it; in
 * the empty parts of an open column (a gap, the add row) on that column's nearest item; on a closed column, the column
 * itself (it goes to the end). Off everything, the nearest one wins, so a drop in the gap between two days still lands.
 */
export const columnsAndItems: CollisionDetection = (args) => {
  const point = args.pointerCoordinates ?? { x: args.collisionRect.left + 16, y: args.collisionRect.top + 16 }
  const atPoint = {
    ...args,
    pointerCoordinates: point,
    collisionRect: { top: point.y, bottom: point.y, left: point.x, right: point.x, width: 0, height: 0 },
  }
  const columns = args.droppableContainers.filter((entry) => kindOf(entry) === 'column')
  if (kindOf(args.active) === 'column') {
    const hit = pointerWithin({ ...atPoint, droppableContainers: columns })
    return hit.length > 0 ? hit : closestCenter({ ...atPoint, droppableContainers: columns })
  }
  const items = args.droppableContainers.filter((entry) => kindOf(entry) === 'item')
  const overItem = pointerWithin({ ...atPoint, droppableContainers: items })
  if (overItem.length > 0) {
    return overItem
  }
  const overColumn = pointerWithin({ ...atPoint, droppableContainers: columns })[0]
  if (overColumn) {
    const inside = items.filter((entry) => columnIdOf(entry) === overColumn.id)
    return inside.length > 0 ? closestCenter({ ...atPoint, droppableContainers: inside }) : [overColumn]
  }
  return closestCenter({ ...atPoint, droppableContainers: items.length > 0 ? items : columns })
}
