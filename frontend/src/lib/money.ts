const formatter = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 0,
})

export function formatMinor(priceMinor: number): string {
  return formatter.format(priceMinor / 100)
}

/**
 * The discount shown on a package, in whole percent, rounded down: a page may show a little less than the real
 * discount but never more (4.000 → 2.990 is 25,25 %, shown as 25; 24.000 → 14.990 is 37,5 %, shown as 37).
 */
export function discountPercent(priceMinor: number, originalPriceMinor: number): number {
  if (originalPriceMinor <= 0 || priceMinor >= originalPriceMinor) return 0
  // In basis points first, so floating point cannot turn an exact 33 % into 32.
  return Math.floor(Math.round((1 - priceMinor / originalPriceMinor) * 10000) / 100)
}
