/** "62,5" → 62.5, "" → null, anything else → NaN; what the coach types into a number box. */
export function numberOf(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  if (trimmed === '') return null
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN
}

/** A stored number back into a box: 62.5 → "62,5", null → "". */
export function textOf(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}
