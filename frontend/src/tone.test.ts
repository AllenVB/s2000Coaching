import { describe, expect, it } from 'vitest'

import { sourceFiles } from '@/testSupport/sourceFiles'

/**
 * The product speaks to people as "sen". Half of it used to say "siz" (the landing page said "sen", the member area
 * "siz"), which reads as two different companies. This keeps it one voice: it reads the real source files and fails,
 * naming the file and the word, when a "siz" form turns up again.
 *
 * <p>Three files are left out on purpose: the health-data consent, the story consent and the ready-made legal texts.
 * They carry wording a person agrees to or is informed by under KVKK, written in the formal register legal texts use;
 * a consent statement or a privacy notice does not change register because the rest of the app did.
 */

const LEGAL = [
  '/src/components/member/HealthDataConsent.tsx',
  '/src/components/member/StoryConsentPanel.tsx',
  '/src/lib/legalTemplates.ts',
]
const LETTER = 'A-Za-zÇĞİÖŞÜçğıöşü'

/** Words that end like a "siz" form but are not one: "henüz" is "yet", "deniz" is "sea". */
const NOT_SIZ = new Set(['henüz', 'deniz', 'geniz'])

/**
 * Case endings a word can take after the "siz" form: programınız-ı, koçunuz-a, şifrenizi-n, koçunuz-la, salonunuz-daki.
 * Without them "programınızı" slipped through, because a letter follows the ending.
 */
const CASE = '(?:[ıiuü]|[ae]|[dt][ae]|[dt][ae]n|[dt][ae]ki|[ıiuü]n|l[ae]|[dt][ıiuü]r|ki)?'

/** Possessives and verbs for "you (plural)": koçunuz, programınızı, yapabilirsiniz, kaydederseniz, şifreniz. */
const SIZ_ENDING = new RegExp(
  `(?<![${LETTER}])[${LETTER}]*(?:ınız|iniz|unuz|ünüz|(?<=[aeıioöuü])n(?:ız|iz|uz|üz))${CASE}(?![${LETTER}])`,
  'giu',
)

/** The pronouns themselves. "size" is left out on purpose: it is also the `size` prop of a component. */
const SIZ_PRONOUN = new RegExp(`(?<![${LETTER}.\\-_])(?:siz|sizin|sizi|sizden|sizinle|sizce)(?![${LETTER}_\\-])`, 'giu')

/** "size" is the pronoun only when a Turkish word follows it ("size uygun", "size atadığı"); `size` as a prop never is. */
const SIZE_PRONOUN = new RegExp(
  `(?<![${LETTER}.\\-_])size\\s+(?:uygun|atadığı|özel|ait|ulaş\\p{L}*|gönder\\p{L}*|yardım\\p{L}*|bilgi|verilen|yazdığı|hazırla\\p{L}*|söyle\\p{L}*)`,
  'giu',
)

/** The polite plural commands: "yazın", "girin", "seçin". The "sen" form is the bare stem: "yaz", "gir", "seç". */
const COMMANDS = [
  'girin', 'seçin', 'yazın', 'yapın', 'doldurun', 'yapıştırın', 'verin', 'inceleyin', 'bakın', 'doğrulayın', 'kullanın',
  'kaydedin', 'değiştirin', 'ekleyin', 'başlayın', 'başvurun', 'edin', 'iletin', 'kopyalayın', 'dokunun', 'gönderin',
  'belirleyin', 'yenileyin', 'düzeltin', 'bırakın', 'düzenleyin', 'silin', 'olun', 'odaklanın', 'işaretleyin', 'etmeyin',
  'deneyin', 'unutmayın', 'çekin', 'yükleyin', 'oluşturun', 'başlatın', 'yanıtlayın', 'bildirin', 'alın', 'geçin', 'çizin',
  'görün', 'basın',
]
const COMMAND = new RegExp(`(?<![${LETTER}])(?:${COMMANDS.join('|')})(?![${LETTER}])`, 'giu')

const sources = sourceFiles()

function offenders(pattern: RegExp): string[] {
  const found: string[] = []
  for (const [file, source] of Object.entries(sources)) {
    if (file.endsWith('.test.ts') || file.endsWith('.test.tsx') || LEGAL.includes(file)) continue
    for (const match of source.matchAll(pattern)) {
      if (!NOT_SIZ.has(match[0].toLowerCase())) found.push(`${file.replace('/src/', '')}: ${match[0]}`)
    }
  }
  return found
}

describe('tone of voice', () => {
  it('never says "siz": no possessive or verb form for "you (plural)"', () => {
    expect(offenders(SIZ_ENDING)).toEqual([])
  })

  it('never says the pronoun "siz" (sizin, sizi, sizinle)', () => {
    expect(offenders(SIZ_PRONOUN)).toEqual([])
  })

  it('never says the pronoun "size" ("size uygun", "size atadığı")', () => {
    expect(offenders(SIZE_PRONOUN)).toEqual([])
  })

  it('never gives a polite plural command: "yaz", not "yazın"', () => {
    expect(offenders(COMMAND)).toEqual([])
  })
})
