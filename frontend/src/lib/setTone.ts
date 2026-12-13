/**
 * How hard a set is, as a shade of the brand orange: warm-up and feel sets pale, working sets the plain orange,
 * failure and drop sets deep. Back-off sets are working sets at a lighter load, so they share the working shade.
 * The mobile app (Mobile-Coaching `src/lib/setTone.ts`) uses the same three shades.
 */
export type SetTone = 'soft' | 'work' | 'hard'

export function setToneOf(type: string | null | undefined): SetTone {
  switch (type) {
    case 'ISINMA':
    case 'HISSETME':
      return 'soft'
    case 'TUKENIS':
    case 'DROP':
      return 'hard'
    default:
      return 'work'
  }
}

/** A set kind's pill on the dark pages. The deep shade is filled with white text, so it stays readable. */
export const SET_TONE_PILL: Record<SetTone, string> = {
  soft: 'border border-primary/25 bg-primary/5 text-[#f2b393]',
  work: 'border border-primary/50 bg-primary/15 text-primary',
  hard: 'border border-[#c2380e] bg-[#c2380e] text-white',
}

/** A set kind written as a word (no pill); the deep shade as text is the brand's deep orange. */
export const SET_TONE_TEXT: Record<SetTone, string> = {
  soft: 'text-[#f2b393]',
  work: 'text-primary',
  hard: 'text-primary-deep',
}

type Rgb = [number, number, number]

/** A set's box in the plan PDF (paper): its fill, and the colour of what is written in it. */
export const SET_TONE_PAPER: Record<SetTone, { fill: Rgb; ink: Rgb; kind: Rgb }> = {
  soft: { fill: [255, 243, 236], ink: [24, 22, 21], kind: [184, 113, 77] },
  work: { fill: [255, 226, 210], ink: [24, 22, 21], kind: [217, 83, 28] },
  hard: { fill: [194, 56, 14], ink: [255, 255, 255], kind: [255, 255, 255] },
}
