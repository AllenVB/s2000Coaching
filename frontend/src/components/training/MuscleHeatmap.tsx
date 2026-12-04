import { useMemo, useRef, useState } from 'react'

import { BACK_BODY, FRONT_BODY, type BodyShape } from '@/lib/anatomy/bodyShapes'
import { haptic } from '@/lib/haptics'
import { HEAT_COLORS, heatLevel, muscleLabel, rankedMuscles, type Muscle, type MuscleLoad } from '@/lib/muscleMap'

/** Degrees the figure turns per pixel dragged; a full drag across a phone is about one turn. */
const DEG_PER_PX = 0.9
/** Moving less than this between finger down and up is a tap on a muscle, not a turn. */
const TAP_PX = 6

const FRONT_MUSCLES = new Set(FRONT_BODY.map((shape) => shape.muscle))

function fillOf(level: number): string {
  return level === 0 ? 'color-mix(in srgb, var(--color-text-muted) 26%, transparent)' : HEAT_COLORS[level - 1]
}

/** The nearest angle at or after `angle` that shows the front (`side` 0) or the back (`side` 180). */
function nearestShowing(angle: number, side: 0 | 180): number {
  const turns = Math.round((angle - side) / 360)
  return turns * 360 + side
}

/**
 * A body seen from the front and the back, each muscle coloured by how hard it was worked: green for the least through
 * yellow and orange to red for the most, grey for not at all. Drag sideways to turn the figure round (it settles on the
 * nearer side when let go, a quick flick turns it over); tap a muscle, or a row of the list, to read its set count.
 * The figure takes the sideways drag itself, so the page's tabs and screens do not turn under it.
 */
export function MuscleHeatmap({ load, unit = 'set' }: { load: MuscleLoad; unit?: string }) {
  const ranked = useMemo(() => rankedMuscles(load), [load])
  const max = ranked[0]?.sets ?? 0
  const [angle, setAngle] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [selected, setSelected] = useState<Muscle | null>(null)
  const drag = useRef<{ id: number; x: number; start: number; turning: boolean; lastX: number; lastAt: number } | null>(null)

  const facingBack = (((Math.round(angle) % 360) + 360) % 360) > 90 && (((Math.round(angle) % 360) + 360) % 360) < 270
  const showSide = (side: 0 | 180) => setAngle((current) => nearestShowing(current, side))
  const select = (muscle: Muscle | null) => {
    setSelected(muscle)
    if (muscle) {
      haptic('select')
      // Turn to the side the muscle is drawn on, if it is not in sight.
      const onFront = FRONT_MUSCLES.has(muscle)
      if (onFront === facingBack) showSide(onFront ? 0 : 180)
    }
  }
  const selectedSets = selected ? (ranked.find((row) => row.muscle === selected)?.sets ?? 0) : 0

  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-start">
      <div>
        <div
          data-no-swipe=""
          role="img"
          aria-label={`Kas haritası, ${facingBack ? 'arkadan' : 'önden'} görünüm. Çevirmek için yana sürükle.`}
          className="relative mx-auto h-[360px] w-[200px] cursor-grab select-none active:cursor-grabbing"
          style={{ perspective: '900px', touchAction: 'pan-y' }}
          onPointerDown={(event) => {
            drag.current = { id: event.pointerId, x: event.clientX, start: angle, turning: false, lastX: event.clientX, lastAt: Date.now() }
          }}
          onPointerMove={(event) => {
            const d = drag.current
            if (!d || d.id !== event.pointerId) return
            const dx = event.clientX - d.x
            if (!d.turning) {
              if (Math.abs(dx) < TAP_PX) return
              d.turning = true
              event.currentTarget.setPointerCapture(event.pointerId)
              setDragging(true)
            }
            d.lastX = event.clientX
            d.lastAt = Date.now()
            setAngle(d.start + dx * DEG_PER_PX)
          }}
          onPointerUp={(event) => {
            const d = drag.current
            drag.current = null
            if (!d || d.id !== event.pointerId) return
            if (!d.turning) {
              // A tap: the muscle under the finger, or nothing (an empty spot clears the choice).
              const hit = document.elementFromPoint(event.clientX, event.clientY)
              const muscle = hit?.getAttribute('data-muscle') as Muscle | null
              select(muscle && hit?.hasAttribute('data-worked') ? muscle : null)
              return
            }
            setDragging(false)
            const dx = event.clientX - d.x
            const speed = (event.clientX - d.lastX) / Math.max(1, Date.now() - d.lastAt)
            const current = d.start + dx * DEG_PER_PX
            // A flick turns the figure on to the next side; otherwise it settles on the nearer one.
            const target = Math.abs(speed) > 0.6 ? Math.round(current / 180 + Math.sign(speed) * 0.5) * 180 : Math.round(current / 180) * 180
            setAngle(target)
          }}
          onPointerCancel={() => {
            drag.current = null
            setDragging(false)
            setAngle((current) => Math.round(current / 180) * 180)
          }}
        >
          {/* The floor the figure stands on, so the turn reads as a body turning rather than a card flipping. */}
          <div aria-hidden="true" className="absolute inset-x-6 bottom-0 h-5 rounded-[50%] bg-black/40 blur-md" />
          <div
            className={`relative h-full w-full ${dragging ? '' : 'transition-transform duration-500 ease-spring'} motion-reduce:transition-none`}
            style={{ transformStyle: 'preserve-3d', transform: `rotateY(${angle}deg)` }}
          >
            <BodyFace shapes={FRONT_BODY} load={load} max={max} selected={selected} />
            <BodyFace shapes={BACK_BODY} load={load} max={max} selected={selected} back />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          {(
            [
              { side: 0, label: 'Ön' },
              { side: 180, label: 'Arka' },
            ] as const
          ).map(({ side, label }) => {
            const active = side === 180 ? facingBack : !facingBack
            return (
              <button
                key={label}
                type="button"
                onClick={() => showSide(side)}
                aria-pressed={active}
                className={`min-h-10 rounded-full border px-4 text-xs font-semibold uppercase tracking-wide transition-colors ${
                  active ? 'border-primary bg-primary/15 text-primary' : 'border-border text-text-secondary hover:text-text-primary'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-center text-xs text-text-muted">Sürükleyerek çevir · kasa dokun</p>
      </div>

      <div className="min-w-0 space-y-4">
        <p aria-live="polite" className="min-h-11 rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm">
          {selected ? (
            <>
              <span className="font-semibold text-text-primary">{muscleLabel(selected)}</span>
              <span className="text-text-secondary">
                {' · '}
                {selectedSets.toLocaleString('tr-TR')} {unit}
              </span>
            </>
          ) : (
            <span className="text-text-muted">Bir kasa dokun ya da listeden seç.</span>
          )}
        </p>

        <Legend />

        {ranked.length > 0 ? (
          <ul className="space-y-1.5">
            {ranked.map(({ muscle, sets }) => {
              const level = heatLevel(sets, max)
              return (
                <li key={muscle}>
                  <button
                    type="button"
                    onClick={() => select(selected === muscle ? null : muscle)}
                    aria-pressed={selected === muscle}
                    className={`flex min-h-10 w-full items-center gap-3 rounded-lg px-2 text-left text-xs transition-colors ${
                      selected === muscle ? 'bg-surface-high' : 'hover:bg-surface-elevated'
                    }`}
                  >
                    <span className="w-28 shrink-0 truncate font-semibold text-text-primary">{muscleLabel(muscle)}</span>
                    <span className="h-2 min-w-0 flex-1 basis-0 overflow-hidden rounded-full bg-surface-high">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${Math.max(6, (sets / max) * 100)}%`, background: HEAT_COLORS[level - 1] }}
                      />
                    </span>
                    <span className="w-14 shrink-0 text-right tabular-nums text-text-secondary">
                      {sets.toLocaleString('tr-TR')} {unit}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
    </div>
  )
}

function BodyFace({
  shapes,
  load,
  max,
  selected,
  back = false,
}: {
  shapes: BodyShape[]
  load: MuscleLoad
  max: number
  selected: Muscle | null
  back?: boolean
}) {
  return (
    <svg
      viewBox="0 0 100 200"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full overflow-visible"
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: back ? 'rotateY(180deg)' : undefined }}
    >
      {shapes.map((shape, index) => {
        const level = shape.muscle ? heatLevel(load[shape.muscle], max) : 0
        const isSelected = shape.muscle !== null && shape.muscle === selected
        return (
          <polygon
            key={index}
            points={shape.points}
            data-muscle={shape.muscle ?? undefined}
            data-worked={level > 0 ? '' : undefined}
            fill={shape.muscle ? fillOf(level) : 'var(--color-surface-high)'}
            stroke={isSelected ? 'var(--color-text-primary)' : 'var(--color-surface)'}
            strokeWidth={isSelected ? 1.2 : 0.7}
            strokeLinejoin="round"
            className="transition-[fill] duration-300"
          />
        )
      })}
    </svg>
  )
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
      <span className="flex items-center gap-2">
        Az
        <span className="flex overflow-hidden rounded-full">
          {HEAT_COLORS.map((color) => (
            <span key={color} className="h-2.5 w-5" style={{ background: color }} />
          ))}
        </span>
        Çok
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: fillOf(0) }} />
        Çalışılmadı
      </span>
    </div>
  )
}
