import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { useMyCardioPlan } from '@/api/cardioApi'
import { useMyOwnPlans } from '@/api/ownPlanApi'
import { useMemberMealPhotos } from '@/api/mealPhotoApi'
import { useMyNutritionPlan } from '@/api/nutritionApi'
import { useMyTrainingPlan, useMyWorkoutLogs } from '@/api/trainingApi'
import { useMemberWeeklyNutrition } from '@/api/weeklyNutritionApi'
import { CardioPlanView } from '@/components/cardio/CardioPlanView'
import { ActivityLog } from '@/components/history/ActivityLog'
import { DailyIntakeLog } from '@/components/history/DailyIntakeLog'
import { WorkoutHistoryList } from '@/components/history/WorkoutHistoryList'
import { WorkoutTableLogger } from '@/components/history/WorkoutTableLogger'
import { HealthDataConsent } from '@/components/member/HealthDataConsent'
import { DayTypeTabs } from '@/components/nutrition/DayTypeTabs'
import { MacroSummary } from '@/components/nutrition/MacroSummary'
import { MealPhotoDiary } from '@/components/nutrition/MealPhotoDiary'
import { NutritionTable } from '@/components/nutrition/NutritionTable'
import { WeeklyNutritionAlbum } from '@/components/nutrition/WeeklyNutritionAlbum'
import { useMemberProfileSync } from '@/hooks/useMemberProfileSync'
import { PdfButton } from '@/components/plans/PdfButton'
import { usePlanDownload } from '@/lib/pdf/usePlanDownload'
import { ArrowLeftIcon, ArrowRightIcon, HistoryIcon, PencilIcon, PlusIcon } from '@/components/ui/icons'
import { ComingSoonCard, PageHeading } from '@/components/ui/PageHeading'
import { TabPanel } from '@/components/ui/TabPanel'
import { SectionTabs, tabFromParam } from '@/components/ui/SectionTabs'
import { todayIso } from '@/lib/date'
import { suggestedDayId } from '@/lib/workoutStats'
import { dayTypeLabel, type NutritionDayType } from '@/types/nutrition'

const TABS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'kardiyo', label: 'Kardiyo' },
] as const

type Tab = (typeof TABS)[number]['value']
type View = 'plan' | 'gir' | 'gecmis'

const ENTRY_TITLE: Record<Tab, string> = {
  antrenman: 'Bugünün antrenmanı',
  beslenme: 'Bugünün beslenmesi',
  kardiyo: 'Bugünün adım ve kardiyosu',
}

const ENTRY_LABEL: Record<Tab, string> = {
  antrenman: 'Bugünün antrenmanını gir',
  beslenme: 'Bugünün beslenmesini gir',
  kardiyo: 'Bugünün adım ve kardiyosunu gir',
}

const HISTORY_TITLE: Record<Tab, string> = {
  antrenman: 'Geçmiş antrenmanlarım',
  beslenme: 'Geçmiş beslenme verilerim',
  kardiyo: 'Geçmiş adım ve kardiyo verilerim',
}

/**
 * "Planlarım": one tab each for training, nutrition and cardio. A tab shows the coach's plan; "+" at the top right
 * opens today's entry for that kind, and "Geçmiş verilerim" under the plan opens what was entered before. The view
 * lives in the address (?gorunum=gir|gecmis), so the phone's back button returns to the plan.
 */
export function MemberPlansPage() {
  const { member } = useMemberProfileSync()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const tab = tabFromParam(params.get('sekme'), [...TABS]) as Tab
  const gorunum = params.get('gorunum')
  const view: View = gorunum === 'gir' || gorunum === 'gecmis' ? gorunum : 'plan'
  const date = params.get('tarih') ?? undefined
  const dayId = params.get('gun') ?? undefined
  const download = usePlanDownload(member?.fullName ?? null)
  const consented = Boolean(member?.healthDataConsentAt)

  const changeTab = (next: string) =>
    setParams(view === 'plan' ? { sekme: next } : { sekme: next, gorunum: view }, { replace: true })
  const open = (next: Exclude<View, 'plan'>, extra: Record<string, string> = {}) =>
    setParams({ sekme: tab, gorunum: next, ...extra }, { state: { fromPlan: true } })
  const back = () => {
    if ((location.state as { fromPlan?: boolean } | null)?.fromPlan) {
      navigate(-1)
    } else {
      setParams({ sekme: tab }, { replace: true })
    }
  }
  const editOn = (day: string) => setParams({ sekme: tab, gorunum: 'gir', tarih: day }, { replace: true })

  return (
    <>
      <PageHeading
        title="Planlarım"
        action={
          view === 'plan' ? (
            <button
              type="button"
              onClick={() => open('gir')}
              aria-label={ENTRY_LABEL[tab]}
              title="Bugünün verilerini gir"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-lg shadow-primary/30 transition-transform hover:scale-105 active:scale-95"
            >
              <PlusIcon className="h-6 w-6" />
            </button>
          ) : null
        }
      />
      <SectionTabs label="Plan türü" tabs={[...TABS]} value={tab} onChange={changeTab} />
      <TabPanel tabs={TABS} value={tab} onChange={changeTab}>
        {view === 'plan' ? (
          <>
            {tab === 'antrenman' ? (
              <>
                <TrainingProgram download={download} />
                <Link
                  to="/uye/kendi-programlarim"
                  className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-5 text-left transition-colors hover:border-white/20"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <PencilIcon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1 font-semibold text-text-primary">Kendi programlarım</span>
                  <ArrowRightIcon className="h-4 w-4 shrink-0 text-text-muted" />
                </Link>
              </>
            ) : null}
            {tab === 'beslenme' ? <NutritionProgram download={download} /> : null}
            {tab === 'kardiyo' ? <CardioProgram download={download} /> : null}
            <button
              type="button"
              onClick={() => open('gecmis')}
              className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-5 text-left transition-colors hover:border-white/20"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <HistoryIcon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1 font-semibold text-text-primary">Geçmiş verilerim</span>
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-text-muted" />
            </button>
          </>
        ) : (
          <>
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={back}
                aria-label="Plana dön"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-text-secondary hover:text-text-primary"
              >
                <ArrowLeftIcon className="h-4 w-4" />
              </button>
              <h2 className="min-w-0 text-base font-bold text-text-primary">
                {view === 'gir' ? ENTRY_TITLE[tab] : HISTORY_TITLE[tab]}
              </h2>
            </div>
            {tab === 'antrenman' ? (
              view === 'gir' ? (
                <WorkoutEntry key={`${dayId ?? ''}${date ?? ''}`} initialDayId={dayId} initialDate={date} />
              ) : (
                <WorkoutHistoryList
                  onEdit={(log) => setParams({ sekme: tab, gorunum: 'gir', gun: log.dayId, tarih: log.performedOn }, { replace: true })}
                />
              )
            ) : !member ? null : !consented ? (
              <HealthDataConsent />
            ) : tab === 'beslenme' ? (
              view === 'gir' ? <NutritionEntry key={date ?? ''} date={date} /> : <NutritionHistory onEdit={editOn} />
            ) : view === 'gir' ? (
              <ActivityLog key={date ?? ''} view="entry" initialDate={date} />
            ) : (
              <ActivityLog view="history" onEdit={editOn} />
            )}
          </>
        )}
      </TabPanel>
    </>
  )
}

/** Today's (or the chosen) session of the plan, set by set; the day after the last one logged comes up first. */
function WorkoutEntry({ initialDayId, initialDate }: { initialDayId?: string; initialDate?: string }) {
  const { data: coachPlan, isLoading: planLoading } = useMyTrainingPlan()
  const { data: own, isLoading: ownLoading } = useMyOwnPlans()
  const { data: logs, isPending } = useMyWorkoutLogs()
  const [target, setTarget] = useState<{ dayId: string; date: string } | null>(null)

  if (planLoading || ownLoading || isPending) {
    return <div className="h-40 animate-pulse rounded-2xl border border-border bg-surface" />
  }
  // The coach's programme, or one of the member's own when the chosen day is from there (a day id says which).
  const wanted = target?.dayId ?? initialDayId
  const plan = (wanted ? own?.find((candidate) => candidate.days.some((day) => day.id === wanted)) : undefined) ?? coachPlan
  if (!plan || plan.days.length === 0) {
    return (
      <ComingSoonCard
        title="Antrenman Programın Hazırlanıyor"
        description="Koçun programını atadığında tekrar ve kilolarını buraya girebileceksin."
      />
    )
  }
  const date = target?.date ?? initialDate ?? todayIso()
  const dayIds = plan.days.map((day) => day.id)
  const dayId =
    target?.dayId ?? (initialDayId && dayIds.includes(initialDayId) ? initialDayId : suggestedDayId(dayIds, logs ?? [], date)) ?? dayIds[0]
  return <WorkoutTableLogger plan={plan} logs={logs ?? []} dayId={dayId} date={date} onChange={setTarget} />
}

function NutritionEntry({ date }: { date?: string }) {
  const meals = useMemberMealPhotos()
  return (
    <div className="space-y-6">
      <DailyIntakeLog view="entry" initialDate={date} />
      <MealPhotoDiary source={meals} view="entry" />
    </div>
  )
}

function NutritionHistory({ onEdit }: { onEdit: (date: string) => void }) {
  const weekly = useMemberWeeklyNutrition()
  const meals = useMemberMealPhotos()
  return (
    <div className="space-y-10">
      <DailyIntakeLog view="history" onEdit={onEdit} />
      <section>
        <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-text-primary">Öğün Fotoğraflarım</h3>
        <MealPhotoDiary source={meals} view="history" />
      </section>
      <section>
        <h3 className="mb-1 text-sm font-bold uppercase tracking-wider text-text-primary">Haftalık Özet ve Fotoğraf</h3>
        <p className="mb-4 text-xs leading-relaxed text-text-secondary">
          Haftanın toplam kalorisi, yüzdeleri ve tek fotoğrafı; geçmiş haftalar da girilebilir.
        </p>
        <WeeklyNutritionAlbum source={weekly} />
      </section>
    </div>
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
