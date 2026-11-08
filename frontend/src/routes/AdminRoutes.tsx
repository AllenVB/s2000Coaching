import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { AdminAreaLayout } from '@/components/layout/AdminAreaLayout'
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage'
import { AdminMessagesPage } from '@/pages/admin/AdminMessagesPage'
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage'
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage'
import { MemberDataPage } from '@/pages/admin/MemberDataPage'
import { ProgramsPage } from '@/pages/admin/ProgramsPage'
import { BulkAssignPage } from '@/pages/admin/BulkAssignPage'
import { LeadsPage } from '@/pages/admin/LeadsPage'
import { VisitorsPage } from '@/pages/admin/VisitorsPage'
import { ExperiencePage } from '@/pages/admin/ExperiencePage'
import { MemberChangesTab } from '@/pages/admin/tabs/MemberChangesTab'
import { ExerciseCatalogPage } from '@/pages/admin/ExerciseCatalogPage'
import { MemberDetailPage } from '@/pages/admin/MemberDetailPage'
import { MemberListPage } from '@/pages/admin/MemberListPage'
import { NewMemberPage } from '@/pages/admin/NewMemberPage'
import { PlanTemplatesPage } from '@/pages/admin/PlanTemplatesPage'
import { MemberNotesTab } from '@/pages/admin/tabs/MemberNotesTab'
import { MemberFormChecksTab } from '@/pages/admin/tabs/MemberFormChecksTab'
import { MemberAnalysisTab } from '@/pages/admin/tabs/MemberAnalysisTab'
import { MemberCheckInsTab } from '@/pages/admin/tabs/MemberCheckInsTab'
import { MemberMeasurementsTab } from '@/pages/admin/tabs/MemberMeasurementsTab'
import { MemberPhotosTab } from '@/pages/admin/tabs/MemberPhotosTab'
import { MemberMessagesTab } from '@/pages/admin/tabs/MemberMessagesTab'
import { MemberNutritionTab } from '@/pages/admin/tabs/MemberNutritionTab'
import { MemberTrainingTab } from '@/pages/admin/tabs/MemberTrainingTab'
import { MemberProfileTab } from '@/pages/admin/tabs/MemberProfileTab'
import { MemberPrintPage as AdminMemberPrintPage } from '@/pages/admin/MemberPrintPage'
import { MemberMonthlyRecordsTab } from '@/pages/admin/tabs/MemberMonthlyRecordsTab'
import { NotFoundPage } from '@/pages/NotFoundPage'

/** Redirects to a sibling route but keeps the query, which here holds the chosen student. */
function KeepSearchRedirect({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={{ pathname: to, search }} replace />
}

/**
 * Everything under /yonetim, in a module of its own that is loaded when the coach first goes there. Members and
 * visitors never need it. Paths are relative to /yonetim.
 */
export default function AdminRoutes() {
  return (
    <Routes>
      <Route path="/" element={<AdminAreaLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="uyeler" element={<MemberListPage />} />
        <Route path="uyeler/yeni" element={<NewMemberPage />} />
        <Route path="uyeler/:memberId/cikti" element={<AdminMemberPrintPage />} />
        <Route path="uyeler/:memberId" element={<MemberDetailPage />}>
          <Route index element={<MemberProfileTab />} />
          <Route path="antrenman" element={<MemberTrainingTab />} />
          <Route path="beslenme" element={<MemberNutritionTab />} />
          <Route path="olcumler" element={<MemberMeasurementsTab />} />
          <Route path="aylik-veriler" element={<MemberMonthlyRecordsTab />} />
          <Route path="haftalik" element={<MemberCheckInsTab />} />
          <Route path="analiz" element={<MemberAnalysisTab />} />
          <Route path="form-kontrol" element={<MemberFormChecksTab />} />
          <Route path="fotograflar" element={<MemberPhotosTab />} />
          <Route path="degisimlerim" element={<MemberChangesTab />} />
          <Route path="mesajlar" element={<MemberMessagesTab />} />
          <Route path="notlar" element={<MemberNotesTab />} />
        </Route>
        <Route path="mesajlar" element={<AdminMessagesPage />} />
        <Route path="hareketler" element={<ExerciseCatalogPage />} />
        <Route path="sablonlar" element={<PlanTemplatesPage />} />
        <Route path="tecrubelerim" element={<ExperiencePage />} />
        <Route path="basvurular" element={<LeadsPage />} />
        <Route path="ziyaretciler" element={<VisitorsPage />} />
        <Route path="uye-verileri" element={<MemberDataPage />} />
        <Route path="programlar/toplu" element={<BulkAssignPage />} />
        <Route path="programlar" element={<ProgramsPage />}>
          <Route index element={<KeepSearchRedirect to="antrenman" />} />
          <Route path="antrenman" element={<MemberTrainingTab />} />
          <Route path="beslenme" element={<MemberNutritionTab />} />
        </Route>
        <Route path="siparisler" element={<AdminOrdersPage />} />
        <Route path="ayarlar" element={<AdminSettingsPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
