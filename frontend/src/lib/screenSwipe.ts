/** Where a screen sits in the member area's swipe order, or -1 for a page that is not one of them (a sub-page). */
export function screenIndex(paths: readonly string[], pathname: string): number {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return paths.indexOf(path)
}

/**
 * Which way letting go turns: 1 to the next screen, -1 to the previous one, 0 to spring back. Past `ratio` of the width,
 * or a quick flick of at least 40px, turns, as long as there is a screen that way.
 */
export function releaseStep(
  moved: number,
  elapsedMs: number,
  width: number,
  hasPrev: boolean,
  hasNext: boolean,
  ratio = 0.3,
  flickPxPerMs = 0.5,
): -1 | 0 | 1 {
  const step = moved < 0 ? 1 : -1
  if (moved === 0 || (step === 1 ? !hasNext : !hasPrev)) return 0
  const far = Math.abs(moved) > width * ratio
  const flick = Math.abs(moved) / Math.max(1, elapsedMs) > flickPxPerMs && Math.abs(moved) > 40
  return far || flick ? step : 0
}
