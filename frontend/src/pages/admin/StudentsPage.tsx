import { Link } from 'react-router-dom'

import { PageHeading } from '@/components/ui/PageHeading'
import { PageSections, usePageSection } from '@/components/ui/PageSections'
import { MemberDataPage } from '@/pages/admin/MemberDataPage'
import { MemberListPage } from '@/pages/admin/MemberListPage'

const SECTIONS = [
  { value: 'liste', label: 'Öğrenciler' },
  { value: 'toplu', label: 'Toplu veriler' },
] as const

/** "Öğrenciler": everybody, searchable; a name opens the student's whole file. "Toplu veriler" compares them. */
export function StudentsPage() {
  const [section, setSection] = usePageSection(SECTIONS)
  return (
    <>
      <PageHeading
        title="Öğrenciler"
        description="Bir öğrencinin adına bas: planları, kayıtları, ölçümleri, mesajları ve notları tek dosyada."
        action={
          <Link
            to="/yonetim/ogrenciler/yeni"
            className="inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-xs font-bold uppercase tracking-wide text-canvas hover:bg-primary-hover"
          >
            Yeni öğrenci
          </Link>
        }
      />
      <PageSections label="Öğrenciler bölümleri" sections={SECTIONS} value={section} onChange={setSection} />
      {section === 'liste' ? <MemberListPage embedded /> : <MemberDataPage embedded />}
    </>
  )
}
