import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'

import { MemberAreaLayout } from '@/components/layout/MemberAreaLayout'
import { MemberHistoryPage } from '@/pages/member/MemberHistoryPage'
import { MemberQuestionnairePage } from '@/pages/member/MemberQuestionnairePage'
import { MemberMeasurementsPage } from '@/pages/member/MemberMeasurementsPage'
import { MemberMessagesPage } from '@/pages/member/MemberMessagesPage'
import { MemberWorkoutDayPage } from '@/pages/member/MemberWorkoutDayPage'
import { MemberPlansPage } from '@/pages/member/MemberPlansPage'
import { MemberProfilePage } from '@/pages/member/MemberProfilePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/**
 * Everything under /uye, in a module of its own that is loaded when a member first goes there. The landing page's
 * visitors never need any of it, so it does not travel with the landing page. Paths are relative to /uye.
 */
export default function MemberRoutes() {
  return (
    <Routes>
      <Route path="/" element={<MemberAreaLayout />}>
        <Route index element={<Navigate to="/uye/planlarim" replace />} />
        <Route path="planlarim" element={<MemberPlansPage />} />
        <Route path="planlarim/antrenman/:dayId" element={<MemberWorkoutDayPage />} />
        <Route path="olcumlerim" element={<MemberMeasurementsPage />} />
        <Route path="anket" element={<MemberQuestionnairePage />} />
        <Route path="gunluk" element={<MemberHistoryPage />} />
        <Route path="fotograflar" element={<Navigate to="/uye/olcumlerim?sekme=fotograflar" replace />} />
        <Route path="mesajlar" element={<MemberMessagesPage />} />
        <Route path="profil" element={<MemberProfilePage />} />
        {/* Addresses from before the member area was reorganised (bookmarks, old e-mails, notifications). */}
        <Route path="programlarim" element={<KeepQueryRedirect to="/uye/planlarim" />} />
        {/* The print page gave way to the PDF on Planlarım. */}
        <Route path="cikti" element={<Navigate to="/uye/planlarim" replace />} />
        <Route path="programlarim/antrenman/:dayId" element={<OldWorkoutDayRedirect />} />
        <Route path="antrenman" element={<Navigate to="/uye/planlarim?sekme=antrenman" replace />} />
        <Route path="beslenme" element={<Navigate to="/uye/planlarim?sekme=beslenme" replace />} />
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

/** "Programlarım" became "Planlarım"; the tab in the address comes along. */
function KeepQueryRedirect({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={`${to}${search}`} replace />
}

function OldWorkoutDayRedirect() {
  const { dayId } = useParams()
  return <Navigate to={`/uye/planlarim/antrenman/${dayId ?? ''}`} replace />
}
