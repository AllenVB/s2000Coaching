import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'

import { MemberAreaLayout } from '@/components/layout/MemberAreaLayout'
import { MemberMeasurementsPage } from '@/pages/member/MemberMeasurementsPage'
import { MemberMessagesPage } from '@/pages/member/MemberMessagesPage'
import { MemberHomePage } from '@/pages/member/MemberHomePage'
import { MemberWorkoutDayPage } from '@/pages/member/MemberWorkoutDayPage'
import { MemberOwnPlanPage } from '@/pages/member/MemberOwnPlanPage'
import { MemberOwnPlansPage } from '@/pages/member/MemberOwnPlansPage'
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
        <Route index element={<MemberHomePage />} />
        <Route path="planlarim" element={<MemberPlansPage />} />
        <Route path="planlarim/antrenman/:dayId" element={<MemberWorkoutDayPage />} />
        <Route path="kendi-programlarim" element={<MemberOwnPlansPage />} />
        <Route path="kendi-programlarim/:planId" element={<MemberOwnPlanPage />} />
        <Route path="olcumlerim" element={<MemberMeasurementsPage />} />
        {/* Workouts, food and cardio are entered on Planlarım now; the old address opens the same entry there. */}
        <Route path="gunluk" element={<OldLogRedirect />} />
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
        <Route path="olcumler" element={<Navigate to="/uye/olcumlerim?sekme=aylik" replace />} />
        <Route path="verilerim" element={<Navigate to="/uye/olcumlerim?sekme=aylik" replace />} />
        <Route path="haftalik" element={<Navigate to="/uye/olcumlerim?sekme=aylik" replace />} />
        <Route path="form-kontrol" element={<Navigate to="/uye/mesajlar?sekme=form" replace />} />
        <Route path="hikayem" element={<Navigate to="/uye/olcumlerim?sekme=fotograflar" replace />} />
        {/* The starting questionnaire was taken out; old links land on Ana Menü. */}
        <Route path="anket" element={<Navigate to="/uye" replace />} />
        {/* "Geçmiş" said archive; the page is where the day is written down. */}
        <Route path="gecmis" element={<Navigate to="/uye/planlarim?sekme=antrenman&gorunum=gecmis" replace />} />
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

/** "/uye/gunluk?sekme=…" was the log page; its tabs map onto Planlarım's, opened on today's entry. */
function OldLogRedirect() {
  const { search } = useLocation()
  const old = new URLSearchParams(search).get('sekme')
  const tab = old === 'beslenme' ? 'beslenme' : old === 'aktivite' ? 'kardiyo' : 'antrenman'
  return <Navigate to={`/uye/planlarim?sekme=${tab}&gorunum=gir`} replace />
}
