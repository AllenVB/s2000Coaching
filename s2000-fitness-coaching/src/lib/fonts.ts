/**
 * The website's two typefaces (frontend/src/index.css): Bricolage Grotesque for headings and big figures
 * (`font-display`), Plus Jakarta Sans for everything else. React Native picks a font file by family name, not by
 * weight, so a style's fontWeight is turned into the matching file here; a style asks for the heading face with
 * `fontFamily: 'display'`.
 */
export const DISPLAY = 'display'

const BODY: Record<number, string> = {
  400: 'PlusJakartaSans_400Regular',
  500: 'PlusJakartaSans_500Medium',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
}
const BODY_ITALIC: Record<number, string> = {
  400: 'PlusJakartaSans_400Regular_Italic',
  500: 'PlusJakartaSans_500Medium_Italic',
  600: 'PlusJakartaSans_600SemiBold_Italic',
  700: 'PlusJakartaSans_700Bold_Italic',
  800: 'PlusJakartaSans_800ExtraBold_Italic',
}
const HEADING: Record<number, string> = {
  400: 'BricolageGrotesque_400Regular',
  500: 'BricolageGrotesque_500Medium',
  600: 'BricolageGrotesque_600SemiBold',
  700: 'BricolageGrotesque_700Bold',
  800: 'BricolageGrotesque_800ExtraBold',
}

/** "bold" → 700, "900" → 800 (the heaviest file there is), nothing → 400. */
export function weightOf(fontWeight: string | number | undefined): number {
  if (fontWeight === undefined || fontWeight === 'normal') return 400
  if (fontWeight === 'bold') return 700
  const value = typeof fontWeight === 'number' ? fontWeight : Number.parseInt(fontWeight, 10)
  if (Number.isNaN(value)) return 400
  return Math.min(800, Math.max(400, Math.round(value / 100) * 100))
}

/**
 * The font file for a text style, or null where the style names a family of its own (left as it is). The weight
 * is carried by the file, so fontWeight goes back to normal: a bold on top of a bold file would be drawn twice
 * as heavy on Android.
 */
export function fontOf(style: { fontFamily?: string; fontWeight?: string | number; fontStyle?: string }): { fontFamily: string; fontWeight: 'normal'; fontStyle?: 'normal' } | null {
  if (style.fontFamily && style.fontFamily !== DISPLAY) return null
  const weight = weightOf(style.fontWeight)
  if (style.fontFamily === DISPLAY) return { fontFamily: HEADING[weight], fontWeight: 'normal' }
  if (style.fontStyle === 'italic') return { fontFamily: BODY_ITALIC[weight], fontWeight: 'normal', fontStyle: 'normal' }
  return { fontFamily: BODY[weight], fontWeight: 'normal' }
}
