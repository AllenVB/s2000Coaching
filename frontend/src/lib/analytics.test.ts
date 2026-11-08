import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function stubBrowser(options: { dnt?: string; gpc?: boolean; referrer?: string; pathname?: string } = {}) {
  const store = new Map<string, string>()
  vi.stubGlobal('navigator', { doNotTrack: options.dnt ?? '0', globalPrivacyControl: options.gpc ?? false })
  vi.stubGlobal('window', { doNotTrack: undefined, location: { pathname: options.pathname ?? '/' } })
  vi.stubGlobal('document', { referrer: options.referrer ?? '' })
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  })
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const sent = (fetchMock: ReturnType<typeof vi.fn>) => fetchMock.mock.calls.map((call) => JSON.parse(call[1].body as string))

describe('visit counter', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  it('sends the source with the first page of a visit only', async () => {
    const fetchMock = stubBrowser({ referrer: 'https://www.instagram.com/p/x' })
    const { trackPageView } = await import('./analytics')

    trackPageView('/', '?utm_source=instagram&utm_campaign=kasim')
    trackPageView('/hesaplayicilar', '')

    const [first, second] = sent(fetchMock)
    expect(first).toMatchObject({ event: 'PAGEVIEW', path: '/', entry: true, referrer: 'https://www.instagram.com/p/x', utmSource: 'instagram', utmCampaign: 'kasim' })
    expect(second).toMatchObject({ path: '/hesaplayicilar', entry: false })
    expect(second.referrer).toBeUndefined()
  })

  it('never measures the member and management areas', async () => {
    const fetchMock = stubBrowser()
    const { trackPageView } = await import('./analytics')

    trackPageView('/uye/profil', '')
    trackPageView('/yonetim', '')

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('sends nothing, and gives no source to a form, when the visitor asked not to be tracked', async () => {
    const fetchMock = stubBrowser({ dnt: '1' })
    const { trackPageView, trackEvent, visitSourceHeader } = await import('./analytics')

    trackPageView('/', '')
    trackEvent('PACKAGE_ADD')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(visitSourceHeader()).toEqual({})
  })

  it('honours Global Privacy Control too', async () => {
    const fetchMock = stubBrowser({ gpc: true })
    const { trackPageView } = await import('./analytics')

    trackPageView('/', '')

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('hands a form the visit source, percent-encoded, after the visit has started', async () => {
    stubBrowser({ referrer: 'https://google.com/' })
    const { trackPageView, visitSourceHeader } = await import('./analytics')
    expect(visitSourceHeader()).toEqual({})

    trackPageView('/', '?utm_source=google')

    const header = visitSourceHeader()['X-Visit-Source']
    expect(JSON.parse(decodeURIComponent(header))).toMatchObject({ referrer: 'https://google.com/', utmSource: 'google', landing: '/' })
  })

  it('reports the buying steps from the page that is open', async () => {
    const fetchMock = stubBrowser({ pathname: '/' })
    const { trackEvent } = await import('./analytics')

    trackEvent('PACKAGES_VIEW')

    expect(sent(fetchMock)[0]).toMatchObject({ event: 'PACKAGES_VIEW', path: '/', entry: false })
  })
})
