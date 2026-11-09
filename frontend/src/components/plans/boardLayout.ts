/**
 * The arrangement behind every drag-and-drop editor: containers (days, meals) in order, each holding item ids
 * (exercises, foods) in order. Pure functions, so the moves can be tested without a pointer.
 */
export interface Column {
  id: string
  items: string[]
}

export type Board = Column[]

/** The column an id belongs to: the column itself, or the one holding the item. */
export function columnOf(board: Board, id: string): Column | undefined {
  return board.find((column) => column.id === id) ?? board.find((column) => column.items.includes(id))
}

/**
 * Moves an item over another item or over a column. Over an item it takes that item's place: in its own column it
 * lands where that item was; in a later column in front of it, in an earlier one behind it (it came from below). Over a
 * column (its header, or an empty or collapsed day) it goes to the end of it. Returns the same board when nothing would
 * change, so callers can compare by reference.
 */
export function moveItem(board: Board, activeId: string, overId: string): Board {
  const from = board.find((column) => column.items.includes(activeId))
  const to = columnOf(board, overId)
  if (!from || !to || activeId === overId) {
    return board
  }
  const fromIndex = from.items.indexOf(activeId)
  const overIsColumn = to.id === overId
  if (from.id === to.id) {
    const overIndex = overIsColumn ? to.items.length - 1 : to.items.indexOf(overId)
    if (overIndex === fromIndex || overIndex < 0) {
      return board
    }
    const items = [...from.items]
    items.splice(fromIndex, 1)
    items.splice(overIndex, 0, activeId)
    return board.map((column) => (column.id === from.id ? { ...column, items } : column))
  }
  const cameFromBelow = board.indexOf(to) < board.indexOf(from)
  const insertAt = overIsColumn ? to.items.length : Math.max(0, to.items.indexOf(overId) + (cameFromBelow ? 1 : 0))
  return board.map((column) => {
    if (column.id === from.id) {
      return { ...column, items: column.items.filter((id) => id !== activeId) }
    }
    if (column.id === to.id) {
      const items = [...column.items]
      items.splice(insertAt, 0, activeId)
      return { ...column, items }
    }
    return column
  })
}

/** Moves a whole column to where another column is. */
export function moveColumn(board: Board, activeId: string, overId: string): Board {
  const from = board.findIndex((column) => column.id === activeId)
  const over = columnOf(board, overId)
  const to = over ? board.findIndex((column) => column.id === over.id) : -1
  if (from < 0 || to < 0 || from === to) {
    return board
  }
  const next = [...board]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/** True when two boards hold the same columns and items in the same order. */
export function sameBoard(a: Board, b: Board): boolean {
  return (
    a.length === b.length &&
    a.every((column, index) => {
      const other = b[index]
      return (
        column.id === other.id &&
        column.items.length === other.items.length &&
        column.items.every((item, at) => item === other.items[at])
      )
    })
  )
}

/** Moves the item at `index` by `delta` places inside its column; the keyboard and the arrow buttons use this. */
export function nudgeItem(board: Board, itemId: string, delta: -1 | 1): Board {
  const column = board.find((candidate) => candidate.items.includes(itemId))
  if (!column) {
    return board
  }
  const index = column.items.indexOf(itemId)
  const target = index + delta
  if (target < 0 || target >= column.items.length) {
    return board
  }
  return moveItem(board, itemId, column.items[target])
}
