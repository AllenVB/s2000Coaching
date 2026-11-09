import { describe, expect, it } from 'vitest'

import { fileSlug } from './savePdf'

describe('fileSlug', () => {
  it('folds Turkish letters and spaces into a safe file name', () => {
    expect(fileSlug('Ayşe Yılmaz')).toBe('ayse-yilmaz')
    expect(fileSlug('İsmail Çağrı Öztürk')).toBe('ismail-cagri-ozturk')
    expect(fileSlug('  ---  ')).toBe('plan')
  })
})
