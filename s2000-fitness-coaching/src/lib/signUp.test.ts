import { describe, expect, it } from 'vitest'

import { EMPTY_SIGN_UP, validateSignUp, type SignUpForm } from '@/lib/signUp'

const filled: SignUpForm = {
  ...EMPTY_SIGN_UP,
  firstName: 'Ayşe',
  lastName: 'Yılmaz',
  email: 'ayse@example.com',
  age: '27',
  gender: 'FEMALE',
  sportsBackground: '2 yıl fitness',
  password: 'Gizli-parola1',
  passwordRepeat: 'Gizli-parola1',
  acceptedTerms: true,
}

describe('validateSignUp', () => {
  it('opens an account without the health-data consent and sends no height or weight', () => {
    const { errors, body } = validateSignUp({ ...filled, heightCm: '170', weightKg: '60' })

    expect(errors).toEqual({})
    expect(body?.healthDataConsent).toBe(false)
    expect(body?.heightCm).toBeNull()
    expect(body?.weightKg).toBeNull()
  })

  it('asks for height and weight once the consent is ticked, and sends them with it', () => {
    expect(validateSignUp({ ...filled, healthDataConsent: true }).errors).toMatchObject({
      heightCm: expect.any(String),
      weightKg: expect.any(String),
    })

    const { body } = validateSignUp({ ...filled, healthDataConsent: true, heightCm: '170', weightKg: '60,5' })
    expect(body).toMatchObject({ healthDataConsent: true, heightCm: 170, weightKg: 60.5 })
  })

  it('needs the terms of use, a strong password typed twice, and a sensible age', () => {
    const { errors, body } = validateSignUp({ ...filled, acceptedTerms: false, password: 'kisa', passwordRepeat: 'baska', age: '9' })

    expect(body).toBeNull()
    expect(Object.keys(errors).sort()).toEqual(['acceptedTerms', 'age', 'password', 'passwordRepeat'])
  })
})
