import { useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useMyCardioPlan } from '@/api/cardioApi'
import { useMyNutritionPlan } from '@/api/nutritionApi'
import { useMyTrainingPlan } from '@/api/trainingApi'
import { CardioPlanView } from '@/components/cardio/CardioPlanView'
import { FirstSteps } from '@/components/member/FirstSteps'
import { GoalsCard } from '@/components/member/GoalsCard'
import { MonthSummaryCard } from '@/components/member/MonthSummaryCard'
import { MoodCheckInCard } from '@/components/member/MoodCheckInCard'
import { RecentRecordsCard } from '@/components/member/RecentRecordsCard'
import { TodayCard } from '@/components/member/TodayCard'
import { UpcomingAppointmentBanner } from '@/components/appointments/UpcomingAppointmentBanner'
import { RenewalNotice } from '@/components/member/MembershipCard'
import { DayTypeTabs } from '@/components/nutrition/DayTypeTabs'
import { MacroSummary } from '@/components/nutrition/MacroSummary'
import { NutritionTable } from '@/components/nutrition/NutritionTable'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'
import { PdfButton } from '@/components/plans/PdfButton'
import { usePlanDownload } from '@/lib/pdf/usePlanDownload'
import { ComingSoonCard, PageHeading } from '@/components/ui/PageHeading'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { dayTypeLabel, type NutritionDayType } from '@/types/nutrition'

const TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'kardiyo', label: 'Kardiyo' },
] as const

/** "Planlarım": the training, nutrition and cardio plans the coach assigned, one tab each. The member only reads them. */
export function MemberPlansPage() {
  const { member } = useMemberProfileSync()
  const [params, setParams] = useSearchParams()
  const tab = tabFromParam(params.get('sekme'), [...TABS])
  const { data: training } = useMyTrainingPlan()
  const { data: nutrition } = useMyNutritionPlan()
  const { data: cardio } = useMyCardioPlan()
  const download = usePlanDownload(member?.fullName ?? null)
  const hasPlan = Boolean(training || nutrition || cardio)

  return (
    <>
      <PageHeading
        title="Planlarım"
        description="Koçunun hazırladığı antrenman, beslenme ve kardiyo planların. Yaptıklarını Antrenman Verilerim'e yazarsın."
        action={hasPlan ? <PdfButton label="Tümünü PDF indir" onDownload={() => download({ training, nutrition, cardio })} /> : null}
      />
      <RenewalNotice />
      <UpcomingAppointmentBanner />
      <div className="mt-6">
        <FirstSteps />
      </div>
      {member?.healthDataConsentAt ? <TodayCard /> : null}
      {member?.healthDataConsentAt ? <MoodCheckInCard /> : null}
      {/* The plans come before the look back: they are what this page is opened for. */}
      <div className="mt-6">
        <SectionTabs label="Plan türü" tabs={[...TABS]} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })} />
        <TabPanel tabs={TABS} value={tab} onChange={(next) => setParams({ sekme: next }, { replace: true })}>
          {tab === 'antrenman' ? <TrainingProgram download={download} /> : null}
          {tab === 'beslenme' ? <NutritionProgram download={download} /> : null}
          {tab === 'kardiyo' ? <CardioProgram download={download} /> : null}
        </TabPanel>
      </div>
      {member?.healthDataConsentAt ? <RecentRecordsCard /> : null}
      {member?.healthDataConsentAt ? <MonthSummaryCard /> : null}
      {member?.healthDataConsentAt ? <GoalsCard member={member} /> : null}
    </>
  )
}

function TrainingProgram({ download }: { download: Download }) {
  const { data: plan, isLoading, isError, error } = useMyTrainingPlan()

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (isError) {
    return (
      <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Planın yüklenemedi: {error.message}
      </p>
    )
  }
  if (!plan) {
    return (
      <ComingSoonCard
        title="Antrenman Programın Hazırlanıyor"
        description="Koçun programını yüklediğinde günler ve hareketler burada listelenecek."
      />
    )
  }

  return (
    <section>
      <PlanTitle name={plan.name} note={plan.note} pdf={<PdfButton label="Antrenman PDF" onDownload={() => download({ training: plan })} />} />
      <div className="mt-4 space-y-3">
        {plan.days.map((day) => (
          <Link
            key={day.id}
            to={`/uye/planlarim/antrenman/${day.id}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-white/20"
          >
            <span className="min-w-0">
              <span className="block font-semibold text-text-primary">{day.name}</span>
              <span className="mt-0.5 block text-xs text-text-muted">{day.exercises.length} hareket</span>
            </span>
            <span className="text-xs font-semibold uppercase tracking-wide text-primary">Görüntüle →</span>
          </Link>
        ))}
        {plan.days.length === 0 ? (
          <p className="rounded-2xl border border-border bg-surface p-6 text-sm italic text-text-muted">
            Koçun bu plana henüz gün eklemedi; eklediğinde burada görünür.
          </p>
        ) : null}
      </div>
    </section>
  )
}

function NutritionProgram({ download }: { download: Download }) {
  const { data: plan, isLoading, isError, error } = useMyNutritionPlan()
  const [dayType, setDayType] = useState<NutritionDayType>('TRAINING')

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (isError) {
    return (
      <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Planın yüklenemedi: {error.message}
      </p>
    )
  }
  if (!plan) {
    return (
      <ComingSoonCard
        title="Beslenme Programın Hazırlanıyor"
        description="Koçun programını yüklediğinde makro hedeflerin ve öğünlerin burada görünecek."
      />
    )
  }

  return (
    <div className="space-y-6">
      <PlanTitle name={plan.name} note={plan.note} pdf={<PdfButton label="Beslenme PDF" onDownload={() => download({ nutrition: plan })} />} />
      <DayTypeTabs value={dayType} onChange={setDayType} />
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-text-primary">
          {dayTypeLabel(dayType)} Hedefleri
        </h3>
        <MacroSummary plan={plan} dayType={dayType} />
      </section>
      <NutritionTable plan={plan} dayType={dayType} />
    </div>
  )
}

function CardioProgram({ download }: { download: Download }) {
  const { data: plan, isLoading, isError, error } = useMyCardioPlan()

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  if (isError) {
    return (
      <p className="rounded-xl border border-error/40 bg-error/10 p-3.5 text-xs text-error">
        Kardiyo planın yüklenemedi: {error.message}
      </p>
    )
  }
  if (!plan) {
    return (
      <ComingSoonCard
        title="Kardiyo Planın Hazırlanıyor"
        description="Koçun kardiyo planını eklediğinde günler, süreler ve tempo burada görünecek."
      />
    )
  }
  return (
    <>
      <div className="mb-3 flex justify-end">
        <PdfButton label="Kardiyo PDF" onDownload={() => download({ cardio: plan })} />
      </div>
      <CardioPlanView plan={plan} />
    </>
  )
}

type Download = ReturnType<typeof usePlanDownload>

/** A plan's name and note, with its own PDF button beside them. */
function PlanTitle({ name, note, pdf }: { name: string; note: string | null; pdf: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-text-primary">{name}</h2>
        {note ? <p className="mt-1 text-sm text-text-secondary">{note}</p> : null}
      </div>
      {pdf}
    </div>
  )
}
