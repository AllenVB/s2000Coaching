import { Navigate, Route, Routes } from 'react-router-dom'

import { MemberAreaLayout } from '@/components/layout/MemberAreaLayout'
import { MemberHistoryPage } from '@/pages/member/MemberHistoryPage'
import { MemberQuestionnairePage } from '@/pages/member/MemberQuestionnairePage'
import { MemberMeasurementsPage } from '@/pages/member/MemberMeasurementsPage'
import { MemberMessagesPage } from '@/pages/member/MemberMessagesPage'
import { MemberWorkoutDayPage } from '@/pages/member/MemberWorkoutDayPage'
import { MemberProgramsPage } from '@/pages/member/MemberProgramsPage'
import { MemberProfilePage } from '@/pages/member/MemberProfilePage'
import { MemberPrintPage } from '@/pages/member/MemberPrintPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/**
 * Everything under /uye, in a module of its own that is loaded when a member first goes there. The landing page's
 * visitors never need any of it, so it does not travel with the landing page. Paths are relative to /uye.
 */
export default function MemberRoutes() {
  return (
    <Routes>
      <Route path="/" element={<MemberAreaLayout />}>
        <Route index element={<Navigate to="/uye/programlarim" replace />} />
        <Route path="programlarim" element={<MemberProgramsPage />} />
        <Route path="programlarim/antrenman/:dayId" element={<MemberWorkoutDayPage />} />
        <Route path="olcumlerim" element={<MemberMeasurementsPage />} />
        <Route path="anket" element={<MemberQuestionnairePage />} />
        <Route path="gunluk" element={<MemberHistoryPage />} />
        <Route path="fotograflar" element={<Navigate to="/uye/olcumlerim?sekme=fotograflar" replace />} />
        <Route path="mesajlar" element={<MemberMessagesPage />} />
        <Route path="profil" element={<MemberProfilePage />} />
        <Route path="cikti" element={<MemberPrintPage />} />
        {/* Addresses from before the member area was reorganised (bookmarks, old e-mails). */}
        <Route path="antrenman" element={<Navigate to="/uye/programlarim?sekme=antrenman" replace />} />
        <Route path="beslenme" element={<Navigate to="/uye/programlarim?sekme=beslenme" replace />} />
        <Route path="olcumler" element={<Navigate to="/uye/olcumlerim?sekme=haftalik" replace />} />
        <Route path="verilerim" element={<Navigate to="/uye/olcumlerim?sekme=aylik" replace />} />
        <Route path="haftalik" element={<Navigate to="/uye/olcumlerim?sekme=haftalik" replace />} />
        <Route path="form-kontrol" element={<Navigate to="/uye/mesajlar?sekme=form" replace />} />
        <Route path="hikayem" element={<Navigate to="/uye/olcumlerim?sekme=fotograflar" replace />} />
        {/* "Geçmiş" said archive; the page is where the day is written down. */}
        <Route path="gecmis" element={<Navigate to="/uye/gunluk" replace />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
