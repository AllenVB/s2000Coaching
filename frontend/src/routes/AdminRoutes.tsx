import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'

import { AdminAreaLayout } from '@/components/layout/AdminAreaLayout'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { AdminAppointmentsPage } from '@/pages/admin/AdminAppointmentsPage'
import { AdminMessagesPage } from '@/pages/admin/AdminMessagesPage'
import { MemberDetailPage } from '@/pages/admin/MemberDetailPage'
import { NewMemberPage } from '@/pages/admin/NewMemberPage'
import { PlansPage } from '@/pages/admin/PlansPage'
import { SalesPage } from '@/pages/admin/SalesPage'
import { SitePage } from '@/pages/admin/SitePage'
import { StudentsPage } from '@/pages/admin/StudentsPage'
import { MemberAnalysisTab } from '@/pages/admin/tabs/MemberAnalysisTab'
import { MemberChangesTab } from '@/pages/admin/tabs/MemberChangesTab'
import { MemberCheckInsTab } from '@/pages/admin/tabs/MemberCheckInsTab'
import { MemberEatingTab } from '@/pages/admin/tabs/MemberEatingTab'
import { MemberFormChecksTab } from '@/pages/admin/tabs/MemberFormChecksTab'
import { MemberMeasurementsTab } from '@/pages/admin/tabs/MemberMeasurementsTab'
import { MemberMessagesTab } from '@/pages/admin/tabs/MemberMessagesTab'
import { MemberMonthlyRecordsTab } from '@/pages/admin/tabs/MemberMonthlyRecordsTab'
import { MemberNotesTab } from '@/pages/admin/tabs/MemberNotesTab'
import { MemberPhotosTab } from '@/pages/admin/tabs/MemberPhotosTab'
import { MemberProfileTab } from '@/pages/admin/tabs/MemberProfileTab'
import { MemberWorkoutsTab } from '@/pages/admin/tabs/MemberWorkoutsTab'
import { StudentOverviewTab } from '@/pages/admin/tabs/StudentOverviewTab'
import { StudentPlansTab } from '@/pages/admin/tabs/StudentPlansTab'
import { NotFoundPage } from '@/pages/NotFoundPage'

/** Where each part of a student's old address ("/yonetim/uyeler/…/antrenman") now lives in the student's file. */
const LEGACY_STUDENT_TABS: Record<string, string> = {
  '': '',
  antrenman: 'planlar?tur=antrenman',
  beslenme: 'planlar?tur=beslenme',
  olcumler: 'olcumler',
  'aylik-veriler': 'aylik-veriler',
  haftalik: 'haftalik',
  analiz: 'analiz',
  'form-kontrol': 'form-kontrol',
  fotograflar: 'fotograflar',
  degisimlerim: 'degisimlerim',
  mesajlar: 'mesajlar',
  notlar: 'notlar',
  cikti: 'planlar',
}

/** Old student addresses (bookmarks, notifications written before the move) land on the same place in the new file. */
function LegacyStudentRedirect() {
  const { memberId = '', '*': rest = '' } = useParams()
  const target = LEGACY_STUDENT_TABS[rest.split('/')[0]] ?? ''
  return <Navigate to={`/yonetim/ogrenciler/${memberId}${target ? `/${target}` : ''}`} replace />
}

/** Old settings addresses kept their tab in ?bolum=; each tab now lives on Site or Satış. */
function LegacySettingsRedirect() {
  const { search } = useLocation()
  const section = new URLSearchParams(search).get('bolum')
  if (section === 'indirim') return <Navigate to="/yonetim/satis?bolum=kuponlar" replace />
  if (section === 'site') return <Navigate to="/yonetim/site?bolum=icerik" replace />
  return <Navigate to="/yonetim/site?bolum=hesap" replace />
}

/**
 * Everything under /yonetim, in a module of its own that is loaded when the coach first goes there. Six pages: Panel,
 * Öğrenciler (with each student's file), Planlar, Mesajlar, Satış, Site. Paths are relative to /yonetim.
 */
export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AdminAreaLayout />}>
        <Route index element={<AdminDashboardPage />} />

        <Route path="ogrenciler" element={<StudentsPage />} />
        <Route path="ogrenciler/yeni" element={<NewMemberPage />} />
        {/* The print page gave way to the PDF button on the student's Planlar tab. */}
        <Route path="ogrenciler/:memberId/cikti" element={<Navigate to="../planlar" relative="path" replace />} />
        <Route path="ogrenciler/:memberId" element={<MemberDetailPage />}>
          <Route index element={<StudentOverviewTab />} />
          <Route path="planlar" element={<StudentPlansTab />} />
          <Route path="antrenmanlar" element={<MemberWorkoutsTab />} />
          <Route path="beslenme-kayitlari" element={<MemberEatingTab />} />
          <Route path="olcumler" element={<MemberMeasurementsTab />} />
          <Route path="aylik-veriler" element={<MemberMonthlyRecordsTab />} />
          <Route path="haftalik" element={<MemberCheckInsTab />} />
          <Route path="analiz" element={<MemberAnalysisTab />} />
          <Route path="form-kontrol" element={<MemberFormChecksTab />} />
          <Route path="fotograflar" element={<MemberPhotosTab />} />
          <Route path="degisimlerim" element={<MemberChangesTab />} />
          <Route path="mesajlar" element={<MemberMessagesTab />} />
          <Route path="notlar" element={<MemberNotesTab />} />
          <Route path="bilgiler" element={<MemberProfileTab />} />
          <Route path="antrenman" element={<Navigate to="../planlar?tur=antrenman" replace />} />
          <Route path="beslenme" element={<Navigate to="../planlar?tur=beslenme" replace />} />
        </Route>

        <Route path="planlar" element={<PlansPage />} />
        <Route path="mesajlar" element={<AdminMessagesPage />} />
        <Route path="randevular" element={<AdminAppointmentsPage />} />
        <Route path="satis" element={<SalesPage />} />
        <Route path="site" element={<SitePage />} />

        {/* Addresses from before management was folded into six pages. */}
        <Route path="uyeler" element={<Navigate to="/yonetim/ogrenciler" replace />} />
        <Route path="uyeler/yeni" element={<KeepQueryRedirect to="/yonetim/ogrenciler/yeni" />} />
        <Route path="uyeler/:memberId/*" element={<LegacyStudentRedirect />} />
        <Route path="uye-verileri" element={<Navigate to="/yonetim/ogrenciler?bolum=toplu" replace />} />
        <Route path="programlar/*" element={<Navigate to="/yonetim/planlar" replace />} />
        <Route path="sablonlar" element={<Navigate to="/yonetim/planlar" replace />} />
        <Route path="hareketler" element={<Navigate to="/yonetim/planlar?bolum=hareketler" replace />} />
        <Route path="basvurular" element={<Navigate to="/yonetim/satis" replace />} />
        <Route path="siparisler" element={<Navigate to="/yonetim/satis?bolum=siparisler" replace />} />
        <Route path="ayarlar" element={<LegacySettingsRedirect />} />
        <Route path="ziyaretciler" element={<Navigate to="/yonetim/site" replace />} />
        <Route path="tecrubelerim" element={<Navigate to="/yonetim/site?bolum=icerik" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

/** Keeps the query of an old address (the order a new student is created from: ?siparis=…). */
function KeepQueryRedirect({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={{ pathname: to, search }} replace />
}
