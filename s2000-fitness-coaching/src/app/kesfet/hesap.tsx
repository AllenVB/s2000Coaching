import { router } from 'expo-router'
import { View } from 'react-native'

import { LegalLinks } from '@/components/LegalLinks'
import { Body, Button, Card, Eyebrow, Screen, Title } from '@/components/ui'
import { space } from '@/lib/theme'

/** The way in for a visitor: sign in, open an account, and the legal texts to read before either. */
export default function OpenAccount() {
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Hesap</Eyebrow>
        <Title>Giriş yap ya da hesap aç</Title>
        <Body muted>
          Hesapsız her şeye göz atabilirsin. Program kaydetmek, planlarını görmek ve koçunla çalışmak için hesabın
          olmalı.
        </Body>
      </View>
      <View style={{ gap: space.sm }}>
        <Button label="Giriş yap" onPress={() => router.push('/giris')} />
        <Button label="Hesap aç" variant="secondary" onPress={() => router.push('/kayit')} />
      </View>
      <Card style={{ gap: space.xs }}>
        <Body>Koçun senin için hesap açtıysa</Body>
        <Body muted>Giriş ekranında "Şifremi unuttum" ile e-postana gelen kodla kendi şifreni belirle.</Body>
      </Card>
      <View style={{ gap: space.md }}>
        <Eyebrow muted>Kişisel verilerin</Eyebrow>
        <Body muted>
          Verilerinin nasıl işlendiğini Aydınlatma Metni'nde okuyabilirsin. Sağlık verilerin (boy, kilo, ölçüler)
          yalnızca ayrıca vereceğin açık rızayla işlenir.
        </Body>
        <LegalLinks />
      </View>
    </Screen>
  )
}
