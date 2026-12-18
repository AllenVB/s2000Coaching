import { describe, expect, it } from 'vitest'

import { EMPTY_STUDENT, inviteText, newStudentInput } from '@/lib/newStudent'

const filled = { ...EMPTY_STUDENT, email: ' Sporcu@example.com ', fullName: ' Ahmet Yılmaz ', sportsBackground: ' 5 yıl fitness ' }

describe('new student', () => {
  it('sends the trimmed fields and never a height or weight', () => {
    const result = newStudentInput({ ...filled, age: '28', gender: 'MALE' })
    expect(result).toEqual({
      input: { email: 'Sporcu@example.com', fullName: 'Ahmet Yılmaz', phone: '', gender: 'MALE', age: 28, sportsBackground: '5 yıl fitness' },
    })
    expect('input' in result && Object.keys(result.input)).not.toContain('heightCm')
  })

  it('leaves the age out when it is not given', () => {
    expect(newStudentInput(filled)).toMatchObject({ input: { age: null, gender: null } })
  })

  it('names every wrong field', () => {
    const result = newStudentInput({ ...EMPTY_STUDENT, email: 'sporcu', fullName: 'A', phone: '123', age: '12', sportsBackground: 'x' })
    expect(result).toEqual({
      errors: {
        email: 'Geçerli bir e-posta adresi gir',
        fullName: 'Ad soyad en az 2 karakter olmalı',
        phone: 'Geçerli bir telefon numarası gir',
        age: 'Yaş 14 ile 100 arasında olmalı',
        sportsBackground: 'Spor geçmişi en az 3 karakter olmalı',
      },
    })
  })

  it('tells the coach what happened to the code e-mail', () => {
    expect(inviteText('SENT')).toBe('Onay kodu e-postayla gönderildi.')
    expect(inviteText('NOT_CONFIGURED')).toContain('MAIL_HOST')
    expect(inviteText('FAILED')).toContain('Yeni kod gönder')
  })
})
