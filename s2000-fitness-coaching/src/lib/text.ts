/** Turkish-aware search folding: "ayse" finds "Ayşe", "isik" finds "Işık", "SÜLEYMAN" finds "süleyman". */
export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

/**
 * Capitals by Turkish rules ("Giriş" → "GİRİŞ", "Dinlenme" → "DİNLENME"). React Native's textTransform: 'uppercase'
 * ignores the language and writes "GIRIŞ", so labels are uppercased here instead.
 */
export function upper(text: string): string {
  return text.toLocaleUpperCase('tr-TR')
}

/** "17 Aralık 2026" from an ISO date-time; the day as it falls in Türkiye. */
export function dateText(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })
}
