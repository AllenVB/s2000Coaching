import type { CreateMemberInput, MailDelivery, MemberGender } from '@/types/member'

/** The coach's "Yeni öğrenci" form as typed. No height or weight: health data, entered by the student with the consent. */
export interface NewStudentDraft {
  email: string
  fullName: string
  phone: string
  gender: MemberGender | null
  age: string
  sportsBackground: string
}

export const EMPTY_STUDENT: NewStudentDraft = { email: '', fullName: '', phone: '', gender: null, age: '', sportsBackground: '' }

/** What to send, or each wrong field's message, with the website's rules (memberSchema.createMemberSchema). */
export function newStudentInput(draft: NewStudentDraft): { input: CreateMemberInput } | { errors: Partial<Record<keyof NewStudentDraft, string>> } {
  const errors: Partial<Record<keyof NewStudentDraft, string>> = {}
  const email = draft.email.trim()
  const fullName = draft.fullName.trim()
  const phone = draft.phone.trim()
  const age = draft.age.trim()
  const sportsBackground = draft.sportsBackground.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) errors.email = 'Geçerli bir e-posta adresi gir'
  if (fullName.length < 2 || fullName.length > 160) errors.fullName = 'Ad soyad en az 2 karakter olmalı'
  if (phone !== '' && (phone.length < 10 || phone.length > 40)) errors.phone = 'Geçerli bir telefon numarası gir'
  if (age !== '' && !(/^\d+$/.test(age) && Number(age) >= 14 && Number(age) <= 100)) errors.age = 'Yaş 14 ile 100 arasında olmalı'
  if (sportsBackground.length < 3) errors.sportsBackground = 'Spor geçmişi en az 3 karakter olmalı'
  else if (sportsBackground.length > 5000) errors.sportsBackground = 'Spor geçmişi en fazla 5000 karakter olabilir'
  if (Object.keys(errors).length > 0) return { errors }
  return { input: { email, fullName, phone, gender: draft.gender, age: age === '' ? null : Number(age), sportsBackground } }
}

/** What the coach is told about the registration code e-mail (website: MailDeliveryNotice). */
export function inviteText(delivery: MailDelivery): string {
  if (delivery === 'SENT') return 'Onay kodu e-postayla gönderildi.'
  if (delivery === 'NOT_CONFIGURED') {
    return 'Sunucuda e-posta (SMTP) tanımlı değil, bu yüzden onay kodu gönderilmedi; yalnızca sunucu günlüğüne yazıldı. Gerçek üyeler için MAIL_HOST ayarlanmalı.'
  }
  return 'Onay kodu e-postayla gönderilemedi. Üye oluşturuldu ama kodu alamadı, giriş yapamaz. E-posta ayarlarını düzelt (nedeni Site → Hesap → Test e-postası gösterir), sonra öğrencinin dosyasında "Yeni kod gönder"e bas.'
}
