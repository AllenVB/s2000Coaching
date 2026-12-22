import { CardioPlans, NutritionPlans, TrainingPlans } from '@/components/plans/PlanKinds'
import { PageHeading } from '@/components/ui/PageHeading'
import { PageSections, usePageSection } from '@/components/ui/PageSections'
import { usePlanDownload } from '@/lib/pdf/usePlanDownload'
import { ExerciseCatalogPage } from '@/pages/admin/ExerciseCatalogPage'
import { TrainingSystemsPage } from '@/pages/admin/TrainingSystemsPage'

const SECTIONS = [
  { value: 'antrenman', label: 'Antrenman' },
  { value: 'beslenme', label: 'Beslenme' },
  { value: 'kardiyo', label: 'Kardiyo' },
  { value: 'hareketler', label: 'Hareketler' },
  { value: 'sistemler', label: 'Sistemler' },
] as const

/**
 * "Planlar": the template library for all three kinds of plan, built with drag and drop and given to students in one
 * go, plus the exercise catalogue the training editor suggests from. A single student's own plans live in their file.
 */
export function PlansPage() {
  const [section, setSection] = usePageSection(SECTIONS)
  const download = usePlanDownload(null)
  return (
    <>
      <PageHeading
        title="Planlar"
        description="Şablonunu bir kez yaz, sürükle bırakla düzenle, öğrencilerine ver. Bir öğrenciye özel değişiklik onun dosyasındaki Planlar'dan yapılır."
      />
      <PageSections label="Plan türü" sections={SECTIONS} value={section} onChange={setSection} />
      {section === 'antrenman' ? <TrainingPlans onDownload={download} /> : null}
      {section === 'beslenme' ? <NutritionPlans onDownload={download} /> : null}
      {section === 'kardiyo' ? <CardioPlans onDownload={download} /> : null}
      {section === 'hareketler' ? <ExerciseCatalogPage embedded /> : null}
      {section === 'sistemler' ? <TrainingSystemsPage /> : null}
    </>
  )
}
