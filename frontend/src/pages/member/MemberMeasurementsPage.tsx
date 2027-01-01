import { useSearchParams } from 'react-router-dom'

import type { Member } from '@/types/member'

import { useMemberRecordSource } from '@/api/monthlyRecordApi'
import { HealthDataConsent } from '@/components/member/HealthDataConsent'
import { MonthlyRecordsPanel } from '@/components/records/MonthlyRecordsPanel'
import { MonthlyTrends } from '@/components/records/MonthlyTrends'
import { MemberPhotosPage } from '@/pages/member/MemberPhotosPage'
import { PageHeading } from '@/components/ui/PageHeading'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'

const TABS = [
  { value: 'aylik', label: 'Aylık Ölçüler' },
  { value: 'fotograflar', label: 'Fotoğraflar' },
] as const

/**
 * "Ölçümlerim": the body figures, in one place — the body tables (one every two weeks, up to three a month, final once saved, earlier ones stay on
 * the page) with how each figure is moving from entry to entry, and the progress photos. There is no weekly follow-up any
 * more: an old "?sekme=haftalik" link lands on the monthly tab. Workouts, food and cardio are entered on Planlarım.
 */
export function MemberMeasurementsPage() {
  const { member } = useMemberProfileSync()
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('sekme'), [...TABS])

  if (!member) {
    return null
  }

  return (
    <>
      <PageHeading
        title="Ölçümlerim"
        description="Vücut verilerin: ölçüler (2 haftada bir), kayıt kayıt gelişimin ve gelişim fotoğrafların. Antrenman ve beslenmeni Planlarım'dan girersin."
      />
      {/* Body figures and weight are health data: nothing is shown or written before the member agrees. */}
      {!member.healthDataConsentAt ? (
        <HealthDataConsent />
      ) : (
        <>
          <SectionTabs label="Ölçüm türü" tabs={[...TABS]} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })} />
          <TabPanel tabs={TABS} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })}>
            {tab === 'aylik' ? <MonthlyTab gender={member.gender} heightCm={member.heightCm} /> : <MemberPhotosPage embedded />}
          </TabPanel>
        </>
      )}
    </>
  )
}

function MonthlyTab({ gender, heightCm }: { gender: Member['gender']; heightCm: number | null }) {
  const source = useMemberRecordSource()
  return (
    <div className="space-y-4">
      {/* How the figures are moving comes first; the table to fill in and the past months follow. */}
      <MonthlyTrends records={source.records ?? []} />
      <p className="rounded-xl border border-border bg-surface p-4 text-xs leading-relaxed text-text-secondary">
        Ölçümünü yaptığın günün tablosunu doldur; <strong className="text-text-primary">2 haftada bir, ayda en fazla 3 kontrol</strong> yapılır.{' '}
        <strong className="text-text-primary">Kaydettiğin veriler sonradan değiştirilemez</strong>; kaydetmeden önce doğruluğunu
        onaylaman istenir. Geçmiş günler için de giriş yapabilirsin.
      </p>
      <MonthlyRecordsPanel source={source} immutable gender={gender} profileHeightCm={heightCm} />
    </div>
  )
}
