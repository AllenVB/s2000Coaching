import { isNativeApp } from '@/lib/native'

/** Hands a finished PDF to the person; see {@link saveFile}. */
export async function savePdf(blob: Blob, fileName: string): Promise<void> {
  return saveFile(blob, fileName, 'application/pdf')
}

/**
 * Hands a finished file to the person. In the app the file is written to the app's cache and the phone's own share
 * sheet opens (the app's web view can neither download nor use the browser's sharing). On a phone browser the share
 * sheet comes up (save to Files, send on WhatsApp, print); elsewhere, and whenever sharing is not possible, the file
 * is downloaded.
 */
export async function saveFile(blob: Blob, fileName: string, type: string): Promise<void> {
  if (isNativeApp()) {
    await shareFromApp(blob, fileName)
    return
  }
  const file = new File([blob], fileName, { type })
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  if (touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName.replace(/\.[a-z0-9]+$/i, '') })
      return
    } catch (error) {
      // Closing the share sheet is a choice, not a failure; anything else falls back to a download.
      if (error instanceof DOMException && error.name === 'AbortError') {
        return
      }
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  // The download has started by the time the click returns, but some browsers read the URL a moment later.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

/** "Ayşe Yılmaz" → "ayse-yilmaz": Turkish letters folded, so the name survives every file system and mail client. */
export function fileSlug(text: string): string {
  const folded = text
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  return folded.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'plan'
}

/** The file's bytes as base64, the form the app's file system takes. */
async function base64Of(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  }
  return btoa(binary)
}

/** In the app: write the file to the cache and open the share sheet (Save to Files, WhatsApp, Print…). */
async function shareFromApp(blob: Blob, fileName: string): Promise<void> {
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const written = await Filesystem.writeFile({ path: fileName, data: await base64Of(blob), directory: Directory.Cache })
  try {
    await Share.share({ title: fileName.replace(/\.[a-z0-9]+$/i, ''), files: [written.uri] })
  } catch (error) {
    // Closing the share sheet is a choice, not a failure.
    if (error instanceof Error && /cancel/i.test(error.message)) return
    throw error
  }
}
