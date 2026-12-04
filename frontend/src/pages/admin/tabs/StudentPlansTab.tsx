import { useSearchParams } from 'react-router-dom'

import { useMemberCardioPlans } from '@/api/cardioApi'
import { useMemberNutritionPlans } from '@/api/nutritionApi'
import { useMemberPlans } from '@/api/trainingApi'
import { MemberOwnPlans } from '@/components/plans/MemberOwnPlans'
import { PdfButton } from '@/components/plans/PdfButton'
import { CardioPlans, NutritionPlans, TrainingPlans } from '@/components/plans/PlanKinds'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { usePlanDownload } from '@/lib/pdf/usePlanDownload'
import { useMemberDetail } from '@/pages/admin/MemberDetailPage'

const KINDS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'kardiyo', label: 'Kardiyo' },
] as const

/** A student's three plans in one place: pick the kind, then build or revise it with the drag-and-drop editor. */
export function StudentPlansTab() {
  const { member } = useMemberDetail()
  const [params, setParams] = useSearchParams()
  const kind = tabFromParam(params.get('tur'), [...KINDS])
  const download = usePlanDownload(member.fullName)
  const training = useMemberPlans(member.id).data?.find((plan) => plan.active)
  const nutrition = useMemberNutritionPlans(member.id).data?.find((plan) => plan.active)
  const cardio = useMemberCardioPlans(member.id).data?.find((plan) => plan.active)
  const hasActive = Boolean(training || nutrition || cardio)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTabs label="Plan türü" tabs={[...KINDS]} value={kind} onChange={(next) => setParams({ tur: next }, { replace: true })} />
        {hasActive ? <PdfButton label="Aktif planlar PDF" onDownload={() => download({ training, nutrition, cardio })} /> : null}
      </div>
      <TabPanel tabs={KINDS} value={kind} onChange={(next) => setParams({ tur: next }, { replace: true })}>
        {kind === 'antrenman' ? (
          <div className="space-y-4">
            <TrainingPlans memberId={member.id} onDownload={download} />
            <MemberOwnPlans memberId={member.id} />
          </div>
        ) : null}
        {kind === 'beslenme' ? <NutritionPlans memberId={member.id} onDownload={download} /> : null}
        {kind === 'kardiyo' ? <CardioPlans memberId={member.id} onDownload={download} /> : null}
      </TabPanel>
    </div>
  )
}
