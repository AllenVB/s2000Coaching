import { fileSlug, savePdf } from '@/lib/pdf/savePdf'
import type { PlanPdfInput } from '@/lib/pdf/planPdf'

/** Builds the PDF (its code and font load on first use) and hands it over. */
export async function downloadPlans(input: PlanPdfInput, today = new Date()): Promise<void> {
  // A training plan alone is the landscape overview (one column a day); mixed documents keep the portrait sections.
  const trainingOnly = input.training && !input.nutrition && !input.cardio
  const blob = trainingOnly
    ? await (await import('@/lib/pdf/trainingTablePdf')).buildTrainingTablePdf({ memberName: input.memberName, plan: input.training! }, today)
    : await (await import('@/lib/pdf/planPdf')).buildPlanPdf(input, today)
  const kinds = [input.training && 'antrenman', input.nutrition && 'beslenme', input.cardio && 'kardiyo'].filter(Boolean)
  const what = kinds.length === 1 ? String(kinds[0]) : 'planlar'
  const date = today.toLocaleDateString('sv-SE')
  await savePdf(blob, `${fileSlug(input.memberName ?? 'sablon')}-${what}-${date}.pdf`)
}

/**
 * Loads the PDF code and font in the background while the page is idle, so pressing a PDF button builds the file at
 * once. Failures are left for the press itself to report.
 */
export function preloadPdfTools(): void {
  const load = () => {
    import('@/lib/pdf/planPdf')
      .then(({ loadFonts }) => loadFonts())
      .catch(() => undefined)
  }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(load, { timeout: 4000 })
  else window.setTimeout(load, 1500)
}
