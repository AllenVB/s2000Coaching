/** What the server takes for a photo (application.yml → PHOTO_MAX_SIZE_BYTES, 8 MB). */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface PickedImage {
  uri: string
  /** The picker leaves these out on some phones. */
  mimeType?: string | null
  fileSize?: number | null
  fileName?: string | null
}

/** Why this picked photo cannot be sent, or null when it can. */
export function imageProblem(image: PickedImage): string | null {
  if (image.fileSize != null && image.fileSize > MAX_PHOTO_BYTES) return 'Fotoğraf en fazla 8 MB olabilir. Daha küçük bir fotoğraf seç.'
  if (image.mimeType && !IMAGE_TYPES.includes(image.mimeType.toLowerCase())) return 'Bu fotoğraf biçimi desteklenmiyor (JPEG, PNG ya da WebP seç).'
  return null
}

/**
 * The file part of a React Native FormData: the picked file by its address, never read into memory. The picker hands
 * back a JPEG unless the photo was a PNG/WebP, so that is the fallback type.
 */
export function imagePart(image: PickedImage, name: string): { uri: string; name: string; type: string } {
  const type = image.mimeType && IMAGE_TYPES.includes(image.mimeType.toLowerCase()) ? image.mimeType.toLowerCase() : 'image/jpeg'
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'
  return { uri: image.uri, name: `${name}.${extension}`, type }
}
