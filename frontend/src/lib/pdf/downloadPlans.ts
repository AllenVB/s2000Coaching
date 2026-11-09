import { fileSlug, savePdf } from '@/lib/pdf/savePdf'
import type { PlanPdfInput } from '@/lib/pdf/planPdf'

/** Builds the PDF (its code and font load on first use) and hands it over. */
export async function downloadPlans(input: PlanPdfInput, today = new Date()): Promise<void> {
  const { buildPlanPdf } = await import('@/lib/pdf/planPdf')
  const blob = await buildPlanPdf(input, today)
  const kinds = [input.training && 'antrenman', input.nutrition && 'beslenme', input.cardio && 'kardiyo'].filter(Boolean)
  const what = kinds.length === 1 ? String(kinds[0]) : 'planlar'
  const date = today.toLocaleDateString('sv-SE')
  await savePdf(blob, `${fileSlug(input.memberName ?? 'sablon')}-${what}-${date}.pdf`)
}
