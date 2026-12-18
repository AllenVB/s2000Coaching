import { View } from 'react-native'

import { PushCard } from '@/components/PushCard'
import { Body, Button, Card, Eyebrow, Screen, Title } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { space } from '@/lib/theme'

export default function CoachProfile() {
  const session = useCoachSession()
  const { signOut } = useAuth()
  if (!session) return null
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Koç</Eyebrow>
        <Title>{session.coach.fullName}</Title>
        <Body muted>{session.coach.email}</Body>
      </View>
      <Card>
        <Body muted>Plan hazırlama, hareket kataloğu ve satış ayarları sitedeki yönetim panelinde. Uygulamada öğrencilerini takip eder, mesajlara ve form videolarına yanıt verir, randevu saatlerini yönetirsin.</Body>
      </Card>
      <PushCard role="coach" />
      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  )
}
