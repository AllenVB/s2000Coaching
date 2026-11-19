/**
 * Where a "Dikkat" reason is dealt with: a message in its thread, a check-in in the Haftalık tab, a booking without a
 * meeting link in Randevular. Anything else opens the student's overview, which shows all of it.
 */
export function attentionLink(code: string, memberId: string): string {
  const student = `/yonetim/ogrenciler/${memberId}`
  switch (code) {
    case 'MESSAGE':
      return `/yonetim/mesajlar?uye=${memberId}`
    case 'CHECK_IN':
      return `${student}/haftalik`
    case 'FORM_CHECK':
      return `${student}/form-kontrol`
    case 'APPOINTMENT_LINK':
      return '/yonetim/randevular'
    case 'NO_WORKOUT':
      return `${student}/antrenmanlar`
    case 'NO_MEASUREMENT':
      return `${student}/olcumler`
    case 'NO_INTAKE':
    case 'NO_DAILY_INTAKE':
    case 'OVER_TARGET':
      return `${student}/beslenme-kayitlari`
    case 'MEMBERSHIP_ENDED':
    case 'MEMBERSHIP_ENDING':
      return `${student}/bilgiler`
    default:
      return student
  }
}
