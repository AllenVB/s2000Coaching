import { describe, expect, it } from 'vitest'

import { registerSchema, updateMyProfileSchema } from '@/schemas/memberSchema'

const signUp = {
  firstName: 'Ahmet',
  lastName: 'Yılmaz',
  email: 'ahmet@example.com',
  age: 27,
  gender: 'MALE' as const,
  sportsBackground: '5 yıl fitness',
  password: 'Gizli-parola1',
  passwordRepeat: 'Gizli-parola1',
  acceptedTerms: true as const,
}

describe('registerSchema', () => {
  it('shouldOpenAnAccountWithoutTheHealthDataConsentOrHeightAndWeight', () => {
    const result = registerSchema.safeParse({ ...signUp, healthDataConsent: false, heightCm: Number.NaN, weightKg: Number.NaN })

    expect(result.success).toBe(true)
    expect(result.data?.heightCm).toBeUndefined()
    expect(result.data?.weightKg).toBeUndefined()
  })

  it('shouldAskForHeightAndWeightWhenTheConsentIsGiven', () => {
    const result = registerSchema.safeParse({ ...signUp, healthDataConsent: true, heightCm: Number.NaN, weightKg: Number.NaN })

    expect(result.success).toBe(false)
    const paths = result.error?.issues.map((issue) => issue.path.join('.'))
    expect(paths).toEqual(expect.arrayContaining(['heightCm', 'weightKg']))
  })

  it('shouldAcceptHeightAndWeightWithTheConsent', () => {
    const result = registerSchema.safeParse({ ...signUp, healthDataConsent: true, heightCm: 182, weightKg: 84.5 })

    expect(result.success).toBe(true)
  })

  it('shouldRequireTheTermsOfUseButNeverThePrivacyNotice', () => {
    const result = registerSchema.safeParse({ ...signUp, acceptedTerms: false, healthDataConsent: false })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toContain('kullanım koşullarını')
  })
})

describe('updateMyProfileSchema', () => {
  it('shouldAcceptAProfileWithoutHeightAndWeight', () => {
    const result = updateMyProfileSchema.safeParse({ age: 30, phone: '', sportsBackground: 'Yüzme', heightCm: Number.NaN })

    expect(result.success).toBe(true)
  })

  it('shouldStillRefuseAnImpossibleHeight', () => {
    const result = updateMyProfileSchema.safeParse({ age: 30, phone: '', sportsBackground: 'Yüzme', heightCm: 20 })

    expect(result.success).toBe(false)
  })
})
