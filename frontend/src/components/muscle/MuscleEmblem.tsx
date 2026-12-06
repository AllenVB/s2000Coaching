import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router-dom'

import { useMyMuscleLoad } from '@/api/trainingApi'
import { regionColors } from '@/lib/muscleBody'
import { emblemCaption, weekTints } from '@/lib/muscleVolume'

/** three.js is large: it is fetched only when the figure is first shown. */
const Body3D = lazy(() => import('@/components/training/Body3D'))

/**
 * The home screen's emblem: the muscle figure turning slowly by itself, coloured by this week's work. It is not
 * handled here; a tap opens Geçmiş verilerim, where the map can be turned and its muscles picked.
 */
export function MuscleEmblem() {
  const { data } = useMyMuscleLoad(7)
  const colors = useMemo(() => regionColors(weekTints(data)), [data])
  const caption = emblemCaption(data)

  return (
    <Link
      to="/uye/planlarim?sekme=antrenman&gorunum=gecmis"
      aria-label={`Kas haritam. ${caption}`}
      className="mt-6 block overflow-hidden rounded-2xl border border-border bg-[#120d0c] transition-colors hover:border-primary/50"
    >
      <div className="pointer-events-none">
        <Suspense fallback={<div className="h-60 animate-pulse bg-surface-elevated" />}>
          <Body3D colors={colors} selected={null} onSelect={() => undefined} facing={{ side: 'front', at: 0 }} className="h-60 rounded-none" />
        </Suspense>
      </div>
      <div className="border-t border-border bg-surface px-4 py-3">
        <p className="text-sm font-bold text-text-primary">Kas haritam</p>
        <p className="text-xs text-text-secondary">{caption}</p>
      </div>
    </Link>
  )
}
