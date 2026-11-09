import { useCallback } from 'react'

import { downloadPlans } from '@/lib/pdf/downloadPlans'
import type { PlanSet } from '@/lib/pdf/planPdf'

/** A downloader for one person's plans (or, with no name, a template), to pass to the plan panels and buttons. */
export function usePlanDownload(memberName: string | null): (plans: PlanSet) => Promise<void> {
  return useCallback((plans: PlanSet) => downloadPlans({ ...plans, memberName }), [memberName])
}
