import { describe, expect, it } from 'vitest'

import { columnOf, moveColumn, moveItem, nudgeItem, sameBoard, type Board } from './boardLayout'

const board: Board = [
  { id: 'd1', items: ['a', 'b', 'c'] },
  { id: 'd2', items: ['x'] },
  { id: 'd3', items: [] },
]

describe('moveItem', () => {
  it('reorders inside a column', () => {
    expect(moveItem(board, 'a', 'c')[0].items).toEqual(['b', 'c', 'a'])
    expect(moveItem(board, 'c', 'a')[0].items).toEqual(['c', 'a', 'b'])
  })

  it('moves down into a later column in front of the item it is dropped on', () => {
    const next = moveItem(board, 'b', 'x')
    expect(next[0].items).toEqual(['a', 'c'])
    expect(next[1].items).toEqual(['b', 'x'])
  })

  it('moves up into an earlier column behind the item it is dropped on', () => {
    const next = moveItem(board, 'x', 'c')
    expect(next[0].items).toEqual(['a', 'b', 'c', 'x'])
    expect(next[1].items).toEqual([])
    expect(moveItem(board, 'x', 'a')[0].items).toEqual(['a', 'x', 'b', 'c'])
  })

  it('moves to the end of a column dropped on its header, including an empty one', () => {
    expect(moveItem(board, 'a', 'd2')[1].items).toEqual(['x', 'a'])
    const next = moveItem(board, 'x', 'd3')
    expect(next[1].items).toEqual([])
    expect(next[2].items).toEqual(['x'])
  })

  it('keeps the same board when nothing changes', () => {
    expect(moveItem(board, 'a', 'a')).toBe(board)
    expect(moveItem(board, 'nope', 'x')).toBe(board)
    expect(moveItem(board, 'c', 'd1')).toBe(board)
  })

  it('never loses or duplicates an item', () => {
    let current = board
    for (const [active, over] of [['a', 'x'], ['x', 'd3'], ['b', 'd2'], ['c', 'a'], ['a', 'd1']] as const) {
      current = moveItem(current, active, over)
      const all = current.flatMap((column) => column.items).sort()
      expect(all).toEqual(['a', 'b', 'c', 'x'])
    }
  })
})

describe('moveColumn', () => {
  it('moves a column to where another one is, also when dropped on one of its items', () => {
    expect(moveColumn(board, 'd3', 'd1').map((column) => column.id)).toEqual(['d3', 'd1', 'd2'])
    expect(moveColumn(board, 'd1', 'x').map((column) => column.id)).toEqual(['d2', 'd1', 'd3'])
    expect(moveColumn(board, 'd1', 'd1')).toBe(board)
  })
})

describe('helpers', () => {
  it('finds the column of an item or of itself', () => {
    expect(columnOf(board, 'x')?.id).toBe('d2')
    expect(columnOf(board, 'd3')?.id).toBe('d3')
    expect(columnOf(board, '?')).toBeUndefined()
  })

  it('nudges one place up or down and stops at the ends', () => {
    expect(nudgeItem(board, 'b', -1)[0].items).toEqual(['b', 'a', 'c'])
    expect(nudgeItem(board, 'b', 1)[0].items).toEqual(['a', 'c', 'b'])
    expect(nudgeItem(board, 'a', -1)).toBe(board)
  })

  it('compares boards by content', () => {
    expect(sameBoard(board, board.map((column) => ({ ...column, items: [...column.items] })))).toBe(true)
    expect(sameBoard(board, moveItem(board, 'a', 'c'))).toBe(false)
  })
})
