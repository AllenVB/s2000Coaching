import { SiteSettingsEditor } from '@/components/admin/SiteSettingsEditor'
import { PageHeading } from '@/components/ui/PageHeading'
import { PageSections, usePageSection } from '@/components/ui/PageSections'
import { AccountSection } from '@/pages/admin/AccountSection'
import { ExperiencePage } from '@/pages/admin/ExperiencePage'
import { VisitorsPage } from '@/pages/admin/VisitorsPage'

const SECTIONS = [
  { value: 'ziyaretciler', label: 'Ziyaretçiler' },
  { value: 'icerik', label: 'İçerik' },
  { value: 'hesap', label: 'Hesap' },
] as const

/** "Site": who visits and from where, what the public pages say, and the coach's own account. */
export function SitePage() {
  const [section, setSection] = usePageSection(SECTIONS)
  return (
    <>
      <PageHeading title="Site" description="Ziyaretçiler, sitedeki metinler ve bağlantılar, hesabın ve e-posta ayarı." />
      <PageSections label="Site bölümleri" sections={SECTIONS} value={section} onChange={setSection} />
      {section === 'ziyaretciler' ? <VisitorsPage embedded /> : null}
      {section === 'icerik' ? (
        <div className="space-y-8">
          <SiteSettingsEditor />
          <ExperiencePage embedded />
        </div>
      ) : null}
      {section === 'hesap' ? <AccountSection /> : null}
    </>
  )
}
