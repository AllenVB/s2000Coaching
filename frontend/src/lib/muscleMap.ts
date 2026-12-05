/** The regions of the 3D body figure (the server's 17 muscles cover them; see `muscleBody.ts`). */
export const MUSCLES = [
  { value: 'chest', label: 'Göğüs' },
  { value: 'frontDelts', label: 'Ön omuz' },
  { value: 'sideDelts', label: 'Yan omuz' },
  { value: 'rearDelts', label: 'Arka omuz' },
  { value: 'trapezius', label: 'Trapez' },
  { value: 'lats', label: 'Kanat (lat)' },
  { value: 'upperBack', label: 'Orta sırt' },
  { value: 'lowerBack', label: 'Bel' },
  { value: 'biceps', label: 'Ön kol (biceps)' },
  { value: 'triceps', label: 'Arka kol (triceps)' },
  { value: 'forearm', label: 'Önkol' },
  { value: 'abs', label: 'Karın' },
  { value: 'obliques', label: 'Yan karın' },
  { value: 'glutes', label: 'Kalça' },
  { value: 'quadriceps', label: 'Ön bacak' },
  { value: 'hamstrings', label: 'Arka bacak' },
  { value: 'adductors', label: 'İç bacak' },
  { value: 'abductors', label: 'Dış kalça' },
  { value: 'calves', label: 'Baldır' },
] as const

export type Muscle = (typeof MUSCLES)[number]['value']

export function muscleLabel(muscle: Muscle): string {
  return MUSCLES.find((entry) => entry.value === muscle)?.label ?? muscle
}
