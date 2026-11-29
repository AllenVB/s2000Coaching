import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/native', () => ({ isNativeApp: () => false }))

import { TapToSave, handOver, saveFile } from './savePdf'

const share = vi.fn()
const click = vi.fn()

function phone(touch: boolean) {
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: touch }),
    setTimeout: () => 0,
  })
  vi.stubGlobal('navigator', { canShare: () => true, share })
  vi.stubGlobal('document', {
    createElement: () => ({ click, remove: () => undefined }),
    body: { append: () => undefined },
  })
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined })
}

const pdf = () => new Blob(['%PDF'], { type: 'application/pdf' })

describe('saveFile in a browser', () => {
  beforeEach(() => {
    share.mockReset()
    click.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('opens the share sheet on a phone', async () => {
    phone(true)
    share.mockResolvedValue(undefined)
    await saveFile(pdf(), 'ayse-beslenme.pdf', 'application/pdf')
    expect(share).toHaveBeenCalledOnce()
    expect(click).not.toHaveBeenCalled()
  })

  it('asks for one more tap when the phone says the tap has expired, with the built file', async () => {
    phone(true)
    share.mockRejectedValue(new DOMException('needs a gesture', 'NotAllowedError'))
    const failure = await saveFile(pdf(), 'ayse-beslenme.pdf', 'application/pdf').catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(TapToSave)
    expect((failure as TapToSave).file.name).toBe('ayse-beslenme.pdf')
    expect(click).not.toHaveBeenCalled()
  })

  it('treats closing the share sheet as a choice', async () => {
    phone(true)
    share.mockRejectedValue(new DOMException('closed', 'AbortError'))
    await expect(saveFile(pdf(), 'plan.pdf', 'application/pdf')).resolves.toBeUndefined()
    expect(click).not.toHaveBeenCalled()
  })

  it('downloads on a computer', async () => {
    phone(false)
    await saveFile(pdf(), 'plan.pdf', 'application/pdf')
    expect(share).not.toHaveBeenCalled()
    expect(click).toHaveBeenCalledOnce()
  })

  it('hands a ready file to the share sheet straight from the tap', async () => {
    phone(true)
    share.mockResolvedValue(undefined)
    const file = new File([pdf()], 'plan.pdf', { type: 'application/pdf' })
    const done = handOver(file)
    // Called before anything is awaited, so the phone still counts the tap.
    expect(share).toHaveBeenCalledWith({ files: [file], title: 'plan' })
    await done
  })
})
