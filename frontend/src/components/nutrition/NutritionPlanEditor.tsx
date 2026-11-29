import { DndContext, MeasuringStrategy, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react'

import {
  useAddMeal,
  useArrangeNutritionPlan,
  useAddMealItem,
  useDeleteMeal,
  useDeleteMealItem,
  useUpdateMeal,
  useUpdateMealItem,
} from '@/api/nutritionApi'
import { DayTypeTabs } from '@/components/nutrition/DayTypeTabs'
import { moveColumn, moveItem, sameBoard, type Board } from '@/components/plans/boardLayout'
import { DragHandle, PlanDragOverlay } from '@/components/plans/DragParts'
import { columnsAndItems, useLiveDragOver, usePlanSensors } from '@/components/plans/dnd'
import { PlanTargetsForm } from '@/components/nutrition/PlanTargetsForm'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { PlusIcon, TrashIcon } from '@/components/ui/icons'
import {
  missingAmounts,
  splitBlocks,
  type Meal,
  type MealItem,
  type MealKind,
  type NutritionDayType,
  type NutritionPlan,
} from '@/types/nutrition'

// Cells look like plain text until pointed at, so a filled plan reads like the printed one.
const cellClasses =
  'h-9 w-full rounded-md border border-transparent bg-transparent px-2 text-sm text-text-primary transition-colors hover:border-border focus:border-primary focus:bg-surface'
// A food's name and amount wrap onto more lines instead of being cut off in a narrow cell (a phone).
const growingCellClasses =
  'block min-h-9 w-full resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 py-[0.4rem] text-sm leading-snug text-text-primary transition-colors [field-sizing:content] hover:border-border focus:border-primary focus:bg-surface'
// An empty amount is what the coach still has to write, so it stands out.
const emptyAmountClasses = 'border-dashed !border-primary/50 bg-primary/5 placeholder:text-primary/70'

/**
 * The plan as one editable table per meal or supplement block, shared by the template page
 * and a member's nutrition tab. Every cell saves when it loses focus; the "+" at the foot of a
 * table adds a row and the trash icon removes one. Enter in an amount cell jumps to the next
 * empty-or-not amount below, so the grams can be filled in straight down the page.
 */
export function NutritionPlanEditor({ plan }: { plan: NutritionPlan }) {
  // The plan has two halves, one for training days and one for rest days; one is edited at a time.
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')
  const { meals, supplements } = splitBlocks(plan, dayType)
  const missing = missingAmounts(plan)

  return (
    <div className="space-y-6" data-nutrition-editor>
      <DayTypeTabs value={dayType} onChange={setDayType} />

      <PlanTargetsForm key={`${plan.id}-${dayType}`} plan={plan} dayType={dayType} />

      <p className={`text-xs ${missing > 0 ? 'text-primary' : 'text-success'}`}>
        {missing > 0
          ? `${missing} kalemin miktarı henüz boş — turuncu kesikli kutuları doldur.`
          : 'Tüm miktarlar dolu.'}
      </p>

      <BlockSection title="Beslenme Programı" kind="MEAL" blocks={meals} plan={plan} dayType={dayType} />
      <BlockSection title="Supplement Planı" kind="SUPPLEMENT" blocks={supplements} plan={plan} dayType={dayType} />
    </div>
  )
}

/**
 * The whole plan's arrangement with one section (say, the training day's meals) replaced by `section`: blocks of other
 * sections keep their places, and the section's blocks take the positions its blocks held before, in the new order.
 */
export function fullMealLayout(plan: NutritionPlan, section: Board): { mealId: string; itemIds: string[] }[] {
  const ordered = [...plan.meals].sort((a, b) => a.displayOrder - b.displayOrder)
  const inSection = new Set(section.map((column) => column.id))
  const items = new Map(section.map((column) => [column.id, column.items]))
  const queue = section.map((column) => column.id)
  return ordered.map((meal) => {
    const mealId = inSection.has(meal.id) ? (queue.shift() ?? meal.id) : meal.id
    return {
      mealId,
      itemIds:
        items.get(mealId) ?? [...meal.items].sort((a, b) => a.displayOrder - b.displayOrder).map((item) => item.id),
    }
  })
}

function boardOfBlocks(blocks: Meal[]): Board {
  return blocks.map((block) => ({
    id: block.id,
    items: [...block.items].sort((a, b) => a.displayOrder - b.displayOrder).map((item) => item.id),
  }))
}

function BlockSection({
  title,
  kind,
  blocks,
  plan,
  dayType,
}: {
  title: string
  kind: MealKind
  blocks: Meal[]
  plan: NutritionPlan
  dayType: NutritionDayType
}) {
  const planId = plan.id
  const arrange = useArrangeNutritionPlan()
  const sensors = usePlanSensors()
  const serverBoard = useMemo(() => boardOfBlocks(blocks), [blocks])
  const [board, setBoard] = useState<Board>(serverBoard)
  const [active, setActive] = useState<{ id: string; kind: 'column' | 'item' } | null>(null)

  useEffect(() => {
    if (!active) {
      setBoard(serverBoard)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverBoard])

  const blocksById = useMemo(() => new Map(blocks.map((block) => [block.id, block])), [blocks])
  const itemsById = useMemo(() => new Map(blocks.flatMap((block) => block.items).map((item) => [item.id, item])), [blocks])

  const onDragStart = (event: DragStartEvent) =>
    setActive({ id: String(event.active.id), kind: event.active.data.current?.kind === 'column' ? 'column' : 'item' })

  // A food follows the pointer from block to block while it is held.
  const onDragOver = useLiveDragOver(board, setBoard)

  const onDragEnd = (event: DragEndEvent) => {
    const kindOfDrag = active?.kind
    setActive(null)
    if (!event.over) {
      setBoard(serverBoard)
      return
    }
    const next =
      kindOfDrag === 'column'
        ? moveColumn(board, String(event.active.id), String(event.over.id))
        : moveItem(board, String(event.active.id), String(event.over.id))
    setBoard(next)
    if (!sameBoard(next, serverBoard)) {
      arrange.mutate({ planId, meals: fullMealLayout(plan, next) }, { onError: () => setBoard(serverBoard) })
    }
  }

  const activeItem = active?.kind === 'item' ? itemsById.get(active.id) : undefined
  const activeBlock = active?.kind === 'column' ? blocksById.get(active.id) : undefined
  const addMeal = useAddMeal()
  const [name, setName] = useState('')
  const noun = kind === 'SUPPLEMENT' ? 'Supplement Bloğu' : 'Öğün'

  const add = () => {
    const trimmed = name.trim()
    if (trimmed.length > 0 && !addMeal.isPending) {
      addMeal.mutate({ planId, input: { name: trimmed, kind, dayType } }, { onSuccess: () => setName('') })
    }
  }

  return (
    <section className="space-y-4">
      <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary">{title}</h3>

      <DndContext
        sensors={sensors}
        collisionDetection={columnsAndItems}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActive(null)
          setBoard(serverBoard)
        }}
      >
        <SortableContext items={board.map((column) => column.id)} strategy={verticalListSortingStrategy}>
          {board.map((column) => {
            const block = blocksById.get(column.id)
            return block ? (
              <BlockTable
                key={block.id}
                block={block}
                items={column.items.map((id) => itemsById.get(id)).filter((item): item is MealItem => Boolean(item))}
              />
            ) : null
          })}
        </SortableContext>
        <PlanDragOverlay>
          {activeItem ? (
            <div className="rounded-xl border border-primary bg-surface-elevated px-4 py-2.5 text-sm text-text-primary shadow-2xl">
              {activeItem.name} {activeItem.amount ? <span className="text-text-secondary">· {activeItem.amount}</span> : null}
            </div>
          ) : null}
          {activeBlock ? (
            <div className="rounded-2xl border border-primary bg-surface-elevated px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary shadow-2xl">
              {activeBlock.name}
            </div>
          ) : null}
        </PlanDragOverlay>
      </DndContext>
      {arrange.isError ? <p role="alert" className="text-xs text-error">Sıralama kaydedilemedi: {arrange.error.message}</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              add()
            }
          }}
          type="text"
          placeholder={kind === 'SUPPLEMENT' ? 'Örn: Uyumadan önce' : 'Örn: Ara öğün'}
          aria-label={`Yeni ${noun.toLowerCase()} adı`}
          className="h-9 w-full max-w-xs rounded-lg border border-border bg-surface px-3 text-sm text-text-primary focus:border-primary"
        />
        <button
          type="button"
          onClick={add}
          disabled={addMeal.isPending || name.trim().length === 0}
          aria-label={`${noun} ekle`}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface-elevated px-3.5 text-xs font-semibold uppercase tracking-wide text-text-primary transition-colors hover:border-primary/60 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <PlusIcon className="h-3.5 w-3.5" />
          {noun} Ekle
        </button>
      </div>
      {addMeal.isError ? <p className="text-xs text-error">{addMeal.error.message}</p> : null}
    </section>
  )
}

function BlockTable({ block, items }: { block: Meal; items: MealItem[] }) {
  // An empty block shows no rows, so a food dropped on it lands on the block itself.
  const sortable = useSortable({ id: block.id, data: { kind: 'column', closed: items.length === 0 } })
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }
  const updateMeal = useUpdateMeal()
  const deleteMeal = useDeleteMeal()
  const [isConfirmingDelete, setConfirmingDelete] = useState(false)

  const rename = (value: string, input: HTMLInputElement) => {
    const trimmed = value.trim()
    if (trimmed.length === 0) {
      input.value = block.name
      return
    }
    if (trimmed !== block.name) {
      updateMeal.mutate({
        mealId: block.id,
        input: { name: trimmed, timeHint: block.timeHint, note: block.note, kind: block.kind },
      })
    }
  }

  return (
    <div
      ref={sortable.setNodeRef}
      style={style}
      className={`overflow-hidden rounded-2xl border bg-surface ${sortable.isDragging ? 'border-primary opacity-40' : 'border-border'}`}
    >
      <div className="flex items-center justify-between gap-1 border-b border-border bg-surface-elevated px-1 py-1">
        <DragHandle
          label={`${block.name} bloğunu taşı`}
          attributes={sortable.attributes}
          listeners={sortable.listeners}
          setActivatorNodeRef={sortable.setActivatorNodeRef}
        />
        <input
          defaultValue={block.name}
          onBlur={(event) => rename(event.target.value, event.target)}
          onKeyDown={blurOnEnter}
          aria-label={`${block.name} adı`}
          className="h-9 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-xs font-bold uppercase tracking-wider text-primary hover:border-border focus:border-primary focus:bg-surface"
        />
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          aria-label={`${block.name} bloğunu sil`}
          className="text-text-muted transition-colors hover:text-error"
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Fixed columns: left to itself the browser squeezed the amount to a sliver on a phone ("250 g" read "25"). */}
      <table className="w-full table-fixed border-collapse">
        <colgroup>
          <col className="w-10" />
          <col />
          <col className="w-[40%] sm:w-[34%]" />
          <col className="w-12" />
        </colgroup>
        <thead className="sr-only">
          <tr>
            <th scope="col">Taşı</th>
            <th scope="col">Besin</th>
            <th scope="col">Miktar</th>
            <th scope="col">İşlem</th>
          </tr>
        </thead>
        <SortableContext id={block.id} items={items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          <tbody>
            {items.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-3 text-xs text-text-muted">
                  Boş blok: aşağıdan ekle ya da başka bir bloktan sürükle.
                </td>
              </tr>
            ) : null}
            <AddItemRow mealId={block.id} />
          </tbody>
        </SortableContext>
      </table>
      {updateMeal.isError ? <p className="px-4 pb-3 text-xs text-error">{updateMeal.error.message}</p> : null}

      {isConfirmingDelete ? (
        <ConfirmDialog
          title="Bloğu Sil"
          confirmLabel="Evet, Sil"
          tone="danger"
          isPending={deleteMeal.isPending}
          error={deleteMeal.isError ? deleteMeal.error.message : null}
          description={`"${block.name}" bloğunu ve içindeki kalemleri silmek istediğine emin misin?`}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() =>
            deleteMeal.mutate({ mealId: block.id }, { onSuccess: () => setConfirmingDelete(false) })
          }
        />
      ) : null}
    </div>
  )
}

function ItemRow({ item }: { item: MealItem }) {
  const sortable = useSortable({ id: item.id, data: { kind: 'item' } })
  const style = { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition }
  const update = useUpdateMealItem()
  const remove = useDeleteMealItem()
  const nameRef = useRef<HTMLTextAreaElement>(null)
  const amountRef = useRef<HTMLTextAreaElement>(null)

  // Both cells are read from the page every time, never from `item`: the server replaces the
  // whole row, so a save that carried a stale sibling value would quietly undo the other edit.
  const save = () => {
    const name = oneLine(nameRef.current?.value ?? '')
    const amount = oneLine(amountRef.current?.value ?? '')
    if (name.length === 0) {
      if (nameRef.current) nameRef.current.value = item.name
      return
    }
    if (name === item.name && amount === (item.amount ?? '')) {
      return
    }
    update.mutate({
      itemId: item.id,
      input: {
        name,
        amount: amount || null,
        calories: item.calories,
        proteinG: item.proteinG,
        carbsG: item.carbsG,
        fatG: item.fatG,
        note: item.note,
      },
    })
  }

  const isEmpty = (item.amount ?? '').trim() === ''

  return (
    <>
      <tr
        ref={sortable.setNodeRef}
        style={style}
        className={`border-t border-border/60 first:border-t-0 ${sortable.isDragging ? 'opacity-30' : ''}`}
      >
        <td className="py-1 pl-1">
          <DragHandle
            label={`${item.name} kalemini taşı`}
            attributes={sortable.attributes}
            listeners={sortable.listeners}
            setActivatorNodeRef={sortable.setActivatorNodeRef}
          />
        </td>
        <td className="px-1.5 py-1">
          <GrowingCell
            ref={nameRef}
            defaultValue={item.name}
            onBlur={save}
            onKeyDown={blurOnEnter}
            maxLength={160}
            label={`${item.name} adı`}
            className={growingCellClasses}
          />
        </td>
        <td className="px-1.5 py-1">
          <GrowingCell
            ref={amountRef}
            defaultValue={item.amount ?? ''}
            onBlur={save}
            onKeyDown={jumpToNextAmount}
            maxLength={60}
            placeholder="gram?"
            amount
            label={`${item.name} miktarı`}
            className={`${growingCellClasses} ${isEmpty ? emptyAmountClasses : ''}`}
          />
        </td>
        <td className="py-1 pr-1 text-right">
          <button
            type="button"
            onClick={() => remove.mutate({ itemId: item.id })}
            disabled={remove.isPending}
            aria-label={`${item.name} kalemini çıkar`}
            className="text-text-muted transition-colors hover:text-error disabled:opacity-50"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </td>
      </tr>
      {update.isError || remove.isError ? (
        <tr>
          <td colSpan={4} className="px-4 pb-2 text-xs text-error">
            {(update.error ?? remove.error)?.message}
          </td>
        </tr>
      ) : null}
    </>
  )
}

/** The "+" row at the foot of a table: a name, an optional amount, Enter or "+" to add. */
function AddItemRow({ mealId }: { mealId: string }) {
  const addItem = useAddMealItem()
  const nameRef = useRef<HTMLInputElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)

  const add = () => {
    const name = nameRef.current?.value.trim() ?? ''
    if (name.length === 0 || addItem.isPending) {
      nameRef.current?.focus()
      return
    }
    addItem.mutate(
      {
        mealId,
        input: { name, amount: amountRef.current?.value.trim() || null },
      },
      {
        onSuccess: () => {
          if (nameRef.current) nameRef.current.value = ''
          if (amountRef.current) amountRef.current.value = ''
          nameRef.current?.focus()
        },
      },
    )
  }

  const addOnEnter = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      add()
    }
  }

  return (
    <>
      <tr className="border-t border-dashed border-border bg-surface-elevated/40">
        <td />
        <td className="px-1.5 py-1">
          <input
            ref={nameRef}
            onKeyDown={addOnEnter}
            maxLength={160}
            placeholder="Yeni besin…"
            aria-label="Yeni besin adı"
            className={cellClasses}
          />
        </td>
        <td className="px-1.5 py-1">
          <input
            ref={amountRef}
            onKeyDown={addOnEnter}
            maxLength={60}
            placeholder="miktar"
            aria-label="Yeni besin miktarı"
            className={cellClasses}
          />
        </td>
        <td className="py-1 pr-1 text-right">
          <button
            type="button"
            onClick={add}
            disabled={addItem.isPending}
            aria-label="Besin ekle"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-canvas transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            <PlusIcon className="h-4 w-4" />
          </button>
        </td>
      </tr>
      {addItem.isError ? (
        <tr>
          <td colSpan={4} className="px-4 pb-2 text-xs text-error">
            {addItem.error.message}
          </td>
        </tr>
      ) : null}
    </>
  )
}

type Field = HTMLInputElement | HTMLTextAreaElement

/** A text a cell holds on one line: a pasted line break becomes a space. */
function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, ' ').trim()
}

/**
 * A table cell's text box that grows downwards with its text, so a long food name or amount wraps instead of being
 * cut off. Browsers that size boxes to their content do it in CSS; for the others the height follows the text here.
 */
function GrowingCell({
  ref,
  label,
  amount = false,
  ...props
}: {
  ref: Ref<HTMLTextAreaElement>
  label: string
  amount?: boolean
  defaultValue: string
  onBlur: () => void
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void
  maxLength: number
  placeholder?: string
  className: string
}) {
  const own = useRef<HTMLTextAreaElement>(null)
  const fit = () => {
    const box = own.current
    if (!box || CSS_FIELD_SIZING) return
    box.style.height = 'auto'
    box.style.height = `${box.scrollHeight}px`
  }
  useLayoutEffect(fit)
  return (
    <textarea
      {...props}
      ref={(node) => {
        own.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      rows={1}
      aria-label={label}
      data-amount={amount ? '' : undefined}
      onInput={fit}
    />
  )
}

const CSS_FIELD_SIZING = typeof window !== 'undefined' && typeof window.CSS?.supports === 'function' && window.CSS.supports('field-sizing', 'content')

function blurOnEnter(event: React.KeyboardEvent<Field>) {
  if (event.key === 'Enter') {
    event.preventDefault()
    event.currentTarget.blur()
  }
}

/** Enter moves down to the next amount cell (which saves this one on blur); on the last, it just saves. */
function jumpToNextAmount(event: React.KeyboardEvent<Field>) {
  if (event.key !== 'Enter') {
    return
  }
  event.preventDefault()
  const root = event.currentTarget.closest('[data-nutrition-editor]')
  const cells = Array.from(root?.querySelectorAll<Field>('[data-amount]') ?? [])
  const next = cells[cells.indexOf(event.currentTarget) + 1]
  if (next) {
    next.focus()
    next.select()
  } else {
    event.currentTarget.blur()
  }
}
