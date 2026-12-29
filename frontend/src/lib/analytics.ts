import { API_BASE_URL } from '@/lib/apiBase'

/**
 * The visit counter for the public site. It is deliberately small in what it knows:
 *
 * - it runs only on the public pages (never in the member or management areas);
 * - it stays silent for anyone whose browser says "do not track" or has Global Privacy Control on;
 * - it sets no cookie and keeps no identifier: the server turns the connection into a value that changes every day;
 * - the one thing the browser remembers, for the length of the visit only, is where the visitor came from (the site
 *   they followed a link from and the campaign tags in the link), so that a form they fill in later can say which link
 *   it came from.
 */
const SOURCE_KEY = 's2000.visitSource'

interface VisitSource {
  referrer: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  landing: string
}

export type TrackedEvent = 'PAGEVIEW' | 'PACKAGES_VIEW' | 'PACKAGE_ADD' | 'CHECKOUT_OPEN'

/** The member and management areas, the API and the sign-in page's own steps are not measured. */
export function isMeasured(pathname: string): boolean {
  return !(pathname.startsWith('/uygulama') || pathname.startsWith('/uye') || pathname.startsWith('/yonetim') || pathname.startsWith('/api'))
}

function optedOut(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }
  const win = window as Window & { doNotTrack?: string }
  return nav.doNotTrack === '1' || win.doNotTrack === '1' || nav.globalPrivacyControl === true
}

function readSource(): VisitSource | null {
  try {
    const raw = sessionStorage.getItem(SOURCE_KEY)
    return raw ? (JSON.parse(raw) as VisitSource) : null
  } catch {
    return null
  }
}

/** Reports a page view; the first one of a visit also carries where the visitor came from. */
export function trackPageView(pathname: string, search: string): void {
  if (!isMeasured(pathname) || optedOut()) {
    return
  }
  let source = readSource()
  const entry = source === null
  if (!source) {
    const params = new URLSearchParams(search)
    source = {
      referrer: document.referrer,
      utmSource: params.get('utm_source') ?? '',
      utmMedium: params.get('utm_medium') ?? '',
      utmCampaign: params.get('utm_campaign') ?? '',
      landing: pathname,
    }
    try {
      sessionStorage.setItem(SOURCE_KEY, JSON.stringify(source))
    } catch {
      // Without storage every page counts as a first page; the totals stay usable.
    }
  }
  send('PAGEVIEW', pathname, entry ? source : null)
}

/** A step towards buying (the packages were seen, one was chosen, the payment window opened). */
export function trackEvent(event: Exclude<TrackedEvent, 'PAGEVIEW'>): void {
  if (optedOut() || !isMeasured(window.location.pathname)) {
    return
  }
  send(event, window.location.pathname, null)
}

/** The header that tells the server where a person who is submitting a form came from; empty when unknown or opted out. */
export function visitSourceHeader(): Record<string, string> {
  if (optedOut()) {
    return {}
  }
  const source = readSource()
  return source ? { 'X-Visit-Source': encodeURIComponent(JSON.stringify(source)) } : {}
}

function send(event: TrackedEvent, path: string, source: VisitSource | null): void {
  try {
    void fetch(`${API_BASE_URL}/api/analytics/collect`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event,
        path,
        entry: source !== null,
        referrer: source?.referrer || undefined,
        utmSource: source?.utmSource || undefined,
        utmMedium: source?.utmMedium || undefined,
        utmCampaign: source?.utmCampaign || undefined,
      }),
    }).catch(() => undefined)
  } catch {
    // Counting visits must never get in the way of the page.
  }
}
