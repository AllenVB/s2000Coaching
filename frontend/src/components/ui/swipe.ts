/** Shared by the paged tab content ({@link TabPanel}) and the member area's screen swiping ({@link ScreenSwiper}). */

/** Past this share of the width, or with a quick flick, letting go turns the page. */
export const COMMIT_RATIO = 0.3
export const FLICK_PX_PER_MS = 0.5
/** How far the finger travels before the direction is decided, and how clearly sideways it must be. */
export const LOCK_PX = 10
export const HORIZONTAL_BIAS = 1.2
/** At the first or last page the content gives a little and springs back, as iOS pages do. */
export const EDGE_RESISTANCE = 0.25

/** Whether the touch began somewhere that already uses sideways movement: a field, a slider, a table that scrolls. */
export function ownsHorizontalGesture(target: EventTarget | null, root: HTMLElement): boolean {
  for (let node = target instanceof Element ? target : null; node && node !== root; node = node.parentElement) {
    if (node.matches('input, textarea, select, [contenteditable="true"], [data-no-swipe], [role="slider"], [aria-roledescription="sortable"]')) return true
    const style = getComputedStyle(node)
    if ((style.overflowX === 'auto' || style.overflowX === 'scroll') && node.scrollWidth > node.clientWidth) return true
  }
  return false
}

/** Sent to a tab panel to turn it by `detail` (1 or -1), for a swipe that began on the page outside it. */
export const TURN_EVENT = 'swipe-turn'
