import { isNativeApp } from '@/lib/native'

/** Hands a finished PDF to the person; see {@link saveFile}. */
export async function savePdf(blob: Blob, fileName: string): Promise<void> {
  return saveFile(blob, fileName, 'application/pdf')
}

/**
 * The file is built, but the phone wants a fresh tap before it opens the share sheet: Safari lets a page share only
 * right after a tap, and building the file took longer than that. Show a button that calls {@link handOver}.
 */
export class TapToSave extends Error {
  readonly file: File

  constructor(file: File) {
    super('Dosya hazır; kaydetmek için dokun.')
    this.name = 'TapToSave'
    this.file = file
  }
}

/**
 * Hands a finished file to the person. In the app the file is written to the app's cache and the phone's own share
 * sheet opens (the app's web view can neither download nor use the browser's sharing). On a phone browser the share
 * sheet comes up (save to Files, send on WhatsApp, print); if the phone says the tap that started it has expired, a
 * {@link TapToSave} is thrown so the page can ask for one more tap. Elsewhere the file is downloaded.
 */
export async function saveFile(blob: Blob, fileName: string, type: string): Promise<void> {
  if (isNativeApp()) {
    await shareFromApp(blob, fileName)
    return
  }
  const file = new File([blob], fileName, { type })
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: titleOf(fileName) })
      return
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return
      // The tap has expired while the file was built: a download does nothing in a home-screen app on an iPhone,
      // so ask for one more tap instead.
      if (error instanceof DOMException && error.name === 'NotAllowedError') throw new TapToSave(file)
    }
  }
  download(blob, fileName)
}

/**
 * Hands over a file that is already built. Call it straight from a tap with nothing awaited before it, so the phone
 * still counts the tap and opens the share sheet.
 */
export async function handOver(file: File): Promise<void> {
  if (canShareFile(file)) {
    try {
      await navigator.share({ files: [file], title: titleOf(file.name) })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  download(file, file.name)
}

/** Only on a touch screen: a computer that can share (Windows, a Mac) would show a sheet instead of downloading. */
function canShareFile(file: File): boolean {
  const touch = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  return touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
}

function titleOf(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]+$/i, '')
}

function download(blob: Blob, fileName: string) {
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
    await Share.share({ title: titleOf(fileName), files: [written.uri] })
  } catch (error) {
    // Closing the share sheet is a choice, not a failure.
    if (error instanceof Error && /cancel/i.test(error.message)) return
    throw error
  }
}
