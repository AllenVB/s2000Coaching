import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { Account } from '@/components/coach/Account'
import { SiteContent } from '@/components/coach/SiteContent'
import { Visitors } from '@/components/coach/Visitors'
import { Body, Eyebrow, Screen, Segmented, Title } from '@/components/ui'
import { space } from '@/lib/theme'

const SECTIONS = [
  { value: 'ziyaretciler', label: 'Ziyaretçiler' },
  { value: 'icerik', label: 'İçerik' },
  { value: 'hesap', label: 'Hesap' },
] as const

type Section = (typeof SECTIONS)[number]['value']

function sectionOf(value: string | undefined): Section {
  return SECTIONS.find((section) => section.value === value)?.value ?? 'ziyaretciler'
}

/** "Site" (website: SitePage): who visits and from where, what the public pages say, and the coach's own account. */
export default function SitePage() {
  const { bolum } = useLocalSearchParams<{ bolum?: string }>()
  const [picked, setPicked] = useState<{ bolum: string | undefined; section: Section } | null>(null)
  const section = picked && picked.bolum === bolum ? picked.section : sectionOf(bolum)
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Yönetim</Eyebrow>
        <Title>Site</Title>
        <Body muted>Ziyaretçiler, sitedeki metinler ve bağlantılar, hesabın ve e-posta ayarı.</Body>
      </View>
      <Segmented options={[...SECTIONS]} value={section} onChange={(next) => setPicked({ bolum, section: next })} />
      {section === 'ziyaretciler' ? <Visitors /> : null}
      {section === 'icerik' ? <SiteContent /> : null}
      {section === 'hesap' ? <Account /> : null}
    </Screen>
  )
}
