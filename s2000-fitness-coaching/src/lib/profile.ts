/**
 * The member's own details and password, checked the way the website's forms check them (memberSchema:
 * updateMyProfileSchema, changePasswordSchema), so the server's answer is never the first to say what is wrong.
 */
import { isStrongPassword, MAX_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE } from '@/shared/password'
import type { UpdateMemberInput } from '@/types/admin'
import type { Member, UpdateMyProfileBody } from '@/types/member'

export interface ProfileForm {
  age: string
  phone: string
  heightCm: string
  weightKg: string
  sportsBackground: string
}

export type ProfileErrors = Partial<Record<keyof ProfileForm, string>>

export function profileFormOf(member: Member): ProfileForm {
  return {
    age: member.age != null ? String(member.age) : '',
    phone: member.phone ?? '',
    heightCm: member.heightCm != null ? String(member.heightCm) : '',
    weightKg: member.weightKg != null ? String(member.weightKg).replace('.', ',') : '',
    sportsBackground: member.sportsBackground ?? '',
  }
}

function numberOf(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || Number.isNaN(value) ? null : value
}

/**
 * The PATCH body, or what is wrong. Height and weight are health data: with the consent they are optional but must be
 * sensible; without it they are not shown and go as null (the server refuses them otherwise).
 */
export function profileBody(form: ProfileForm, consented: boolean): { errors: ProfileErrors; body: UpdateMyProfileBody | null } {
  const errors: ProfileErrors = {}
  const age = numberOf(form.age)
  if (age === null || !Number.isInteger(age) || age < 14 || age > 100) errors.age = 'Yaş 14 ile 100 arasında olmalı'
  if (form.phone.trim().length > 40) errors.phone = 'Telefon en fazla 40 karakter olabilir'
  const background = form.sportsBackground.trim()
  if (background.length < 3) errors.sportsBackground = 'Spor geçmişi en az 3 karakter olmalı'
  else if (background.length > 5000) errors.sportsBackground = 'Spor geçmişi en fazla 5000 karakter olabilir'

  let heightCm: number | null = null
  let weightKg: number | null = null
  if (consented) {
    heightCm = numberOf(form.heightCm)
    weightKg = numberOf(form.weightKg)
    if (form.heightCm.trim() !== '' && (heightCm === null || !Number.isInteger(heightCm) || heightCm < 100 || heightCm > 250)) {
      errors.heightCm = 'Boy 100 ile 250 cm arasında olmalı'
    }
    if (form.weightKg.trim() !== '' && (weightKg === null || weightKg < 30 || weightKg > 300)) errors.weightKg = 'Kilo 30 ile 300 kg arasında olmalı'
  }

  if (Object.keys(errors).length > 0 || age === null) return { errors, body: null }
  return { errors, body: { age, phone: form.phone.trim(), heightCm, weightKg, sportsBackground: background } }
}

export interface PasswordForm {
  currentPassword: string
  newPassword: string
  newPasswordRepeat: string
}

/** What is wrong with a password change; the current password is asked only when the account already has one. */
export function passwordErrors(form: PasswordForm, hasPassword: boolean): Partial<Record<keyof PasswordForm, string>> {
  const errors: Partial<Record<keyof PasswordForm, string>> = {}
  if (hasPassword && form.currentPassword === '') errors.currentPassword = 'Mevcut şifreni gir'
  if (form.newPassword.length > MAX_PASSWORD_LENGTH || !isStrongPassword(form.newPassword)) errors.newPassword = PASSWORD_RULES_MESSAGE
  if (form.newPassword !== form.newPasswordRepeat) errors.newPasswordRepeat = 'Şifreler aynı değil'
  return errors
}

/* ---------- the coach editing a student (website: MemberProfileTab, updateMemberSchema) ---------- */

export interface StudentForm extends ProfileForm {
  fullName: string
  email: string
  gender: '' | 'FEMALE' | 'MALE' | 'OTHER'
}

export type StudentErrors = Partial<Record<keyof StudentForm, string>>

export function studentFormOf(member: Member): StudentForm {
  return { ...profileFormOf(member), fullName: member.fullName, email: member.email, gender: member.gender ?? '' }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * The PUT body for the coach, or what is wrong. Unlike the member's own form the age may stay empty and the name,
 * e-mail and gender can change; height and weight still only with the student's consent (null otherwise).
 */
export function studentBody(form: StudentForm, consented: boolean): { errors: StudentErrors; body: UpdateMemberInput | null } {
  const own = profileBody({ ...form, age: form.age.trim() === '' ? '20' : form.age }, consented)
  const errors: StudentErrors = { ...own.errors }
  const fullName = form.fullName.trim()
  if (fullName.length < 2) errors.fullName = 'Ad soyad en az 2 karakter olmalı'
  else if (fullName.length > 160) errors.fullName = 'Ad soyad en fazla 160 karakter olabilir'
  const email = form.email.trim()
  if (!EMAIL.test(email) || email.length > 255) errors.email = 'Geçerli bir e-posta adresi gir'
  if (Object.keys(errors).length > 0 || !own.body) return { errors, body: null }
  return {
    errors,
    body: {
      email,
      fullName,
      gender: form.gender === '' ? null : form.gender,
      age: form.age.trim() === '' ? null : own.body.age,
      phone: own.body.phone,
      heightCm: own.body.heightCm,
      weightKg: own.body.weightKg,
      sportsBackground: own.body.sportsBackground,
    },
  }
}
