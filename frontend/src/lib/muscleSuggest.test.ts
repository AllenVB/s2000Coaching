import { describe, expect, it } from 'vitest'

import { groupMuscles, suggestMuscles } from './muscleSuggest'

describe('suggestMuscles', () => {
  it('reads the muscles from common exercise names', () => {
    expect(suggestMuscles('Bench Press', 'GOGUS')).toEqual({ primary: ['GOGUS'], secondary: ['ON_OMUZ', 'TRICEPS'] })
    expect(suggestMuscles('Incline Dumbbell Press', 'GOGUS').primary).toEqual(['GOGUS', 'ON_OMUZ'])
    expect(suggestMuscles('Lat Pulldown', 'SIRT').primary).toEqual(['KANAT'])
    expect(suggestMuscles('Barbell Row', 'SIRT').primary).toEqual(['KANAT', 'TRAPEZ'])
    expect(suggestMuscles('Lateral Raise', 'OMUZ').primary).toEqual(['YAN_OMUZ'])
    expect(suggestMuscles('Cable Pushdown', 'KOL').primary).toEqual(['TRICEPS'])
    expect(suggestMuscles('Back Squat', 'BACAK').primary).toEqual(['ON_BACAK', 'KALCA'])
    expect(suggestMuscles('Standing Calf Raise', 'BACAK').primary).toEqual(['BALDIR'])
  })

  it('prefers the specific name over the general one', () => {
    expect(suggestMuscles('Lying Leg Curl', 'BACAK').primary).toEqual(['ARKA_BACAK'])
    expect(suggestMuscles('Romanian Deadlift', 'BACAK').primary).toEqual(['ARKA_BACAK', 'KALCA'])
    expect(suggestMuscles('Rear Delt Fly', 'OMUZ').primary).toEqual(['ARKA_OMUZ'])
    expect(suggestMuscles('Side Plank', 'KARIN').primary).toEqual(['YAN_KARIN'])
  })

  it('does not read a muscle out of the middle of a word', () => {
    expect(suggestMuscles('Barbell Curl', 'KOL').primary).toEqual(['BICEPS'])
    expect(suggestMuscles('Flat Bench Press', 'GOGUS').primary).toEqual(['GOGUS'])
  })

  it('reads Turkish names', () => {
    expect(suggestMuscles('Şınav', null).primary).toEqual(['GOGUS'])
    expect(suggestMuscles('BARFİKS', null).primary).toEqual(['KANAT'])
  })

  it('falls back on the group for a name it does not know', () => {
    expect(suggestMuscles('Özel Hareket', 'KOL')).toEqual(groupMuscles('KOL'))
    expect(suggestMuscles('Koşu', 'KARDIYO')).toEqual({ primary: [], secondary: [] })
  })
})
