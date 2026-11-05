import { afterEach, describe, expect, it, vi } from 'vitest'

async function headersSentBy(version: string | undefined): Promise<Record<string, string>> {
  vi.resetModules()
  vi.stubEnv('VITE_CLIENT_VERSION', version ?? '')
  const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const { apiFetch } = await import('./api')
  await apiFetch('/api/x')
  return fetchMock.mock.calls[0][1].headers as Record<string, string>
}

describe('apiFetch client version header', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('sends the build number when the build has one', async () => {
    expect((await headersSentBy('7'))['X-Client-Version']).toBe('7')
  })

  it('sends nothing on the website build', async () => {
    expect(await headersSentBy(undefined)).not.toHaveProperty('X-Client-Version')
  })
})
