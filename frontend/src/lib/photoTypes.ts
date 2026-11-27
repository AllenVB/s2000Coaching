/**
 * The photo types the server takes. It re-encodes every photo to strip the EXIF a phone writes into
 * it (where it was taken, on which device), and it can only do that for JPEG and PNG — so WebP is
 * refused rather than kept with its metadata.
 */
export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png'] as const

/** For an `<input type="file" accept>`. */
export const PHOTO_ACCEPT = ACCEPTED_PHOTO_TYPES.join(',')

export const PHOTO_TYPE_ERROR = 'Yalnızca JPEG veya PNG fotoğraf yükleyebilirsin.'

/** Whether the server will take this file's type; it checks the bytes too, this only says so earlier. */
export function isAcceptedPhoto(file: Pick<File, 'type'>): boolean {
  return (ACCEPTED_PHOTO_TYPES as readonly string[]).includes(file.type.toLowerCase())
}
