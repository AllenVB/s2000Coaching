import { beforeEach, describe, expect, it, vi } from 'vitest'

const writeFile = vi.fn()
const share = vi.fn()

vi.mock('@/lib/native', () => ({ isNativeApp: () => true }))
vi.mock('@capacitor/filesystem', () => ({ Directory: { Cache: 'CACHE' }, Filesystem: { writeFile } }))
vi.mock('@capacitor/share', () => ({ Share: { share } }))

import { saveFile } from './savePdf'

describe('saveFile in the app', () => {
  beforeEach(() => {
    writeFile.mockReset().mockResolvedValue({ uri: 'file:///cache/ayse-beslenme.pdf' })
    share.mockReset().mockResolvedValue({})
  })

  it('writes the file to the cache and opens the share sheet with it', async () => {
    await saveFile(new Blob(['%PDF-1.7'], { type: 'application/pdf' }), 'ayse-beslenme.pdf', 'application/pdf')
    expect(writeFile).toHaveBeenCalledWith({ path: 'ayse-beslenme.pdf', data: btoa('%PDF-1.7'), directory: 'CACHE' })
    expect(share).toHaveBeenCalledWith({ title: 'ayse-beslenme', files: ['file:///cache/ayse-beslenme.pdf'] })
  })

  it('treats closing the share sheet as a choice, not a failure', async () => {
    share.mockRejectedValue(new Error('Share canceled'))
    await expect(saveFile(new Blob(['x']), 'plan.pdf', 'application/pdf')).resolves.toBeUndefined()
  })

  it('reports a real failure', async () => {
    writeFile.mockRejectedValue(new Error('Disk dolu'))
    await expect(saveFile(new Blob(['x']), 'plan.pdf', 'application/pdf')).rejects.toThrow('Disk dolu')
  })
})
