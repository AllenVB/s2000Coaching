import { describe, expect, it } from 'vitest'

import { passwordErrors, profileBody, studentBody, studentFormOf, type ProfileForm } from '@/lib/profile'

const form: ProfileForm = { age: '29', phone: ' 0555 000 00 00 ', heightCm: '182', weightKg: '84,5', sportsBackground: '3 yıl fitness' }

describe('own profile', () => {
  it('sends height and weight only with the health-data consent', () => {
    expect(profileBody(form, true).body).toEqual({ age: 29, phone: '0555 000 00 00', heightCm: 182, weightKg: 84.5, sportsBackground: '3 yıl fitness' })
    expect(profileBody(form, false).body).toEqual({ age: 29, phone: '0555 000 00 00', heightCm: null, weightKg: null, sportsBackground: '3 yıl fitness' })
  })

  it('lets height and weight stay empty but not be nonsense', () => {
    expect(profileBody({ ...form, heightCm: '', weightKg: '' }, true).body).toMatchObject({ heightCm: null, weightKg: null })
    expect(profileBody({ ...form, heightCm: '18' }, true).errors.heightCm).toBe('Boy 100 ile 250 cm arasında olmalı')
    expect(profileBody({ ...form, weightKg: '500' }, true).errors.weightKg).toBe('Kilo 30 ile 300 kg arasında olmalı')
  })

  it('checks age and sports background as the website does', () => {
    expect(profileBody({ ...form, age: '12' }, false).errors.age).toBeDefined()
    expect(profileBody({ ...form, age: '' }, false).body).toBeNull()
    expect(profileBody({ ...form, sportsBackground: 'no' }, false).errors.sportsBackground).toBe('Spor geçmişi en az 3 karakter olmalı')
  })
})

describe('password change', () => {
  const strong = 'Güçlü-Şifre-2026'

  it('asks for the current password only when there is one', () => {
    expect(passwordErrors({ currentPassword: '', newPassword: strong, newPasswordRepeat: strong }, true)).toEqual({ currentPassword: 'Mevcut şifreni gir' })
    expect(passwordErrors({ currentPassword: '', newPassword: strong, newPasswordRepeat: strong }, false)).toEqual({})
  })

  it('needs a strong password typed twice the same', () => {
    expect(passwordErrors({ currentPassword: 'x', newPassword: 'kisa', newPasswordRepeat: 'kisa' }, true).newPassword).toBeDefined()
    expect(passwordErrors({ currentPassword: 'x', newPassword: strong, newPasswordRepeat: `${strong}!` }, true)).toEqual({ newPasswordRepeat: 'Şifreler aynı değil' })
  })
})

describe("the coach editing a student", () => {
  const member = {
    fullName: 'Ayşe Yılmaz',
    email: 'ayse@example.com',
    gender: 'FEMALE',
    age: null,
    phone: '',
    heightCm: 168,
    weightKg: 61.5,
    sportsBackground: 'Pilates',
  } as unknown as Parameters<typeof studentFormOf>[0]

  it('keeps an empty age empty and drops height and weight without the consent', () => {
    const { body } = studentBody(studentFormOf(member), false)
    expect(body).toEqual({
      email: 'ayse@example.com',
      fullName: 'Ayşe Yılmaz',
      gender: 'FEMALE',
      age: null,
      phone: '',
      heightCm: null,
      weightKg: null,
      sportsBackground: 'Pilates',
    })
  })

  it('sends height and weight with the consent', () => {
    expect(studentBody(studentFormOf(member), true).body).toMatchObject({ heightCm: 168, weightKg: 61.5 })
  })

  it('says what is wrong with the name, e-mail or age', () => {
    const { errors, body } = studentBody({ ...studentFormOf(member), fullName: 'A', email: 'ayse@', age: '9' }, false)
    expect(body).toBeNull()
    expect(Object.keys(errors).sort()).toEqual(['age', 'email', 'fullName'])
  })
})
