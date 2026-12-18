/**
 * The legal pages the app shows, read from the site (GET /api/site/legal/{slug}) so there is one text, the coach's
 * published one. KVKK, and the Board's principle decision 2026/347: the privacy notice (Aydınlatma Metni) is
 * information and is never "accepted"; the health-data consent (Açık Rıza Metni) is a text and a choice of its own.
 */
export const LEGAL_PAGES = [
  { slug: 'kvkk', title: 'Aydınlatma Metni' },
  { slug: 'acik-riza', title: 'Sağlık Verisi Açık Rıza Metni' },
  { slug: 'kullanim-kosullari', title: 'Kullanım Koşulları' },
] as const

export type LegalSlug = (typeof LEGAL_PAGES)[number]['slug']

export function isLegalSlug(value: unknown): value is LegalSlug {
  return LEGAL_PAGES.some((page) => page.slug === value)
}

export function legalTitle(slug: LegalSlug): string {
  return LEGAL_PAGES.find((page) => page.slug === slug)?.title ?? slug
}
