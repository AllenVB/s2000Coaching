/**
 * What shows while an area's code is being fetched. It stays invisible for the first 150ms, which is longer
 * than a warm cache takes: a fast load shows nothing at all instead of a skeleton that flashes and is gone.
 * Only a slow connection gets to see it, and then it says something is happening.
 */
export function RouteFallback() {
  return (
    <div className="route-fallback min-h-screen" role="status" aria-live="polite" aria-busy="true">
      <div className="mx-auto max-w-[1280px] px-4 pt-6 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-lg bg-surface-elevated" />
          <div className="h-4 w-32 animate-pulse rounded bg-surface-elevated" />
        </div>
        <div className="mt-8 space-y-4">
          <div className="h-8 w-2/3 animate-pulse rounded bg-surface-elevated" />
          <div className="h-32 animate-pulse rounded-2xl bg-surface" />
          <div className="h-32 animate-pulse rounded-2xl bg-surface" />
        </div>
      </div>
      <span className="sr-only">Yükleniyor</span>
    </div>
  )
}
