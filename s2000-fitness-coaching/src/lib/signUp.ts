import { isStrongPassword, MAX_PASSWORD_LENGTH, PASSWORD_RULES_MESSAGE } from '@/shared/password'
import type { MemberGender, RegisterInput } from '@/types/member'

/** The sign-up form as typed: every field a string or a choice, as the inputs give them. */
export interface SignUpForm {
  firstName: string
  lastName: string
  email: string
  age: string
  gender: MemberGender | null
  sportsBackground: string
  password: string
  passwordRepeat: string
  /** The terms of use: a contract, and the one box that has to be ticked. */
  acceptedTerms: boolean
  /** The health-data consent: optional, never a condition of the account (KVKK m. 6, decision 2026/347). */
  healthDataConsent: boolean
  heightCm: string
  weightKg: string
}

export type SignUpErrors = Partial<Record<keyof SignUpForm, string>>

export const EMPTY_SIGN_UP: SignUpForm = {
  firstName: '',
  lastName: '',
  email: '',
  age: '',
  gender: null,
  sportsBackground: '',
  password: '',
  passwordRepeat: '',
  acceptedTerms: false,
  healthDataConsent: false,
  heightCm: '',
  weightKg: '',
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** "84,5" and "84.5" both mean 84.5; anything else is not a number. */
function numberOf(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || Number.isNaN(value) ? null : value
}

/**
 * Checks the form the way the server will (same bounds as RegisterMemberRequest) and builds the request. Height and
 * weight are health data: they are asked, and sent, only with the consent ticked; without it they go as null.
 */
export function validateSignUp(form: SignUpForm): { errors: SignUpErrors; body: RegisterInput | null } {
  const errors: SignUpErrors = {}
  if (form.firstName.trim().length < 2) errors.firstName = 'Adını gir'
  if (form.lastName.trim().length < 2) errors.lastName = 'Soyadını gir'
  if (!EMAIL.test(form.email.trim())) errors.email = 'Geçerli bir e-posta adresi gir'

  const age = numberOf(form.age)
  if (age === null || !Number.isInteger(age) || age < 14 || age > 100) errors.age = 'Yaş 14 ile 100 arasında olmalı'
  if (!form.gender) errors.gender = 'Cinsiyetini seç'
  if (form.sportsBackground.trim().length < 2) errors.sportsBackground = 'Spor geçmişini yaz (yoksa "Yok" yaz)'
  if (form.password.length > MAX_PASSWORD_LENGTH || !isStrongPassword(form.password)) errors.password = PASSWORD_RULES_MESSAGE
  if (form.password !== form.passwordRepeat) errors.passwordRepeat = 'Şifreler aynı değil'
  if (!form.acceptedTerms) errors.acceptedTerms = 'Devam etmek için kullanım koşullarını onaylamalısın'

  let heightCm: number | null = null
  let weightKg: number | null = null
  if (form.healthDataConsent) {
    heightCm = numberOf(form.heightCm)
    weightKg = numberOf(form.weightKg)
    if (heightCm === null || !Number.isInteger(heightCm) || heightCm < 100 || heightCm > 250) errors.heightCm = 'Boy 100 ile 250 cm arasında olmalı'
    if (weightKg === null || weightKg < 30 || weightKg > 300) errors.weightKg = 'Kilo 30 ile 300 kg arasında olmalı'
  }

  if (Object.keys(errors).length > 0 || age === null || !form.gender) return { errors, body: null }
  return {
    errors,
    body: {
      email: form.email.trim(),
      password: form.password,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      age,
      gender: form.gender,
      heightCm,
      weightKg,
      sportsBackground: form.sportsBackground.trim(),
      acceptedTerms: true,
      healthDataConsent: form.healthDataConsent,
    },
  }
}
