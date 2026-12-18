import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { DayList } from '@/components/DayList'
import { LegalLinks } from '@/components/LegalLinks'
import { Text } from '@/components/Text'
import { Body, Button, Card, Eyebrow, Screen, Title } from '@/components/ui'
import { DEMO_PLAN } from '@/lib/demo'
import { colors, space } from '@/lib/theme'

const FEATURES = [
  { title: 'Sana özel plan', text: 'Koçun antrenman, beslenme ve kardiyo planını hedefine göre hazırlar; hepsi Planlarım\'da.' },
  { title: 'Kendi programın', text: 'Hareket kütüphanesinden kendi antrenman programını kur, günlere böl.' },
  { title: 'Hesaplayıcılar', text: '1 tekrar maksimum, günlük protein ve vücut kitle indeksi.' },
]

/**
 * The home page without an account: what the app does, a sample programme to open and read, and the way in. Nothing
 * is sold here and nothing points to a payment: members' accounts are opened by the coach or on the website.
 */
export default function OpenHome() {
  return (
    <Screen>
      <View style={styles.brand}>
        <Eyebrow>Süleyman Emre Arlı</Eyebrow>
        <Text style={styles.wordmark}>S2000 Fitness{'\n'}Coaching</Text>
        <Body muted>Programların, kayıtların ve koçunla yazışmaların tek yerde.</Body>
      </View>
      <View style={{ gap: space.sm }}>
        <Button label="Giriş yap" onPress={() => router.push('/giris')} />
        <Button label="Hesap aç" variant="secondary" onPress={() => router.push('/kayit')} />
      </View>

      <View style={{ gap: space.md }}>
        <Eyebrow muted>Neler var</Eyebrow>
        {FEATURES.map((feature) => (
          <Card key={feature.title} style={{ gap: space.xs }}>
            <Text style={styles.featureTitle}>{feature.title}</Text>
            <Body muted>{feature.text}</Body>
          </Card>
        ))}
      </View>

      <View style={{ gap: space.md }}>
        <Eyebrow muted>Örnek program</Eyebrow>
        <Title>{DEMO_PLAN.name}</Title>
        {DEMO_PLAN.note ? <Body muted>{DEMO_PLAN.note}</Body> : null}
        <DayList days={DEMO_PLAN.days} />
      </View>

      <View style={{ gap: space.md }}>
        <Eyebrow muted>Yasal</Eyebrow>
        <LegalLinks />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  brand: { gap: space.sm, paddingTop: space.lg },
  wordmark: { color: colors.textPrimary, fontSize: 38, fontWeight: '900', letterSpacing: -1, lineHeight: 42 },
  featureTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
})
