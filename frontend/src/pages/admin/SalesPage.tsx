import { CouponsSection } from '@/components/admin/CouponsSection'
import { PageHeading } from '@/components/ui/PageHeading'
import { PageSections, usePageSection } from '@/components/ui/PageSections'
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage'
import { LeadsPage } from '@/pages/admin/LeadsPage'

const SECTIONS = [
  { value: 'basvurular', label: 'Başvurular' },
  { value: 'siparisler', label: 'Siparişler' },
  { value: 'kuponlar', label: 'Kuponlar' },
] as const

/** "Satış": who asked for a pre-assessment, who bought, and the discount codes. */
export function SalesPage() {
  const [section, setSection] = usePageSection(SECTIONS)
  return (
    <>
      <PageHeading title="Satış" description="Ön değerlendirme başvuruları, siparişler ve indirim kodları." />
      <PageSections label="Satış bölümleri" sections={SECTIONS} value={section} onChange={setSection} />
      {section === 'basvurular' ? <LeadsPage embedded /> : null}
      {section === 'siparisler' ? <AdminOrdersPage embedded /> : null}
      {section === 'kuponlar' ? <CouponsSection /> : null}
    </>
  )
}
