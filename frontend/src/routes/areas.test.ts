import { afterEach, describe, expect, it, vi } from 'vitest'

import { reloadOnceIfStale } from './areas'

/** A browser with a session store and a reload that can be counted; the test runner has neither. */
function stubBrowser(options: { storage?: boolean } = {}) {
  const store = new Map<string, string>()
  const reload = vi.fn()
  vi.stubGlobal(
    'sessionStorage',
    options.storage === false
      ? {
          getItem: () => {
            throw new Error('storage unavailable')
          },
          setItem: () => {
            throw new Error('storage unavailable')
          },
          removeItem: () => {
            throw new Error('storage unavailable')
          },
        }
      : {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => void store.set(key, value),
          removeItem: (key: string) => void store.delete(key),
        },
  )
  vi.stubGlobal('window', { location: { reload } })
  return { store, reload }
}

const settled = (promise: Promise<unknown>) =>
  Promise.race([promise.then(() => 'settled', () => 'settled'), new Promise((resolve) => setTimeout(() => resolve('pending'), 20))])

afterEach(() => vi.unstubAllGlobals())

describe('reloadOnceIfStale', () => {
  it('passes a successful download through and clears the flag, so the next deploy is protected again', async () => {
    const { store, reload } = stubBrowser()
    store.set('s2000.staleChunkReload', '1')

    await expect(reloadOnceIfStale(() => Promise.resolve('module'))()).resolves.toBe('module')

    expect(store.has('s2000.staleChunkReload')).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it('reloads the page once when the file is gone, and never settles so nothing renders half-loaded', async () => {
    const { store, reload } = stubBrowser()

    const result = reloadOnceIfStale(() => Promise.reject(new Error('404')))()

    expect(await settled(result)).toBe('pending')
    expect(reload).toHaveBeenCalledTimes(1)
    expect(store.get('s2000.staleChunkReload')).toBe('1')
  })

  it('does not reload a second time: a server that really is down must not reload forever', async () => {
    const { store, reload } = stubBrowser()
    store.set('s2000.staleChunkReload', '1')

    await expect(reloadOnceIfStale(() => Promise.reject(new Error('still gone')))()).rejects.toThrow('still gone')

    expect(reload).not.toHaveBeenCalled()
  })

  it('shows the error rather than risk a reload loop when there is no storage to keep the flag in', async () => {
    const { reload } = stubBrowser({ storage: false })

    await expect(reloadOnceIfStale(() => Promise.reject(new Error('gone')))()).rejects.toThrow('gone')

    expect(reload).not.toHaveBeenCalled()
  })
})
