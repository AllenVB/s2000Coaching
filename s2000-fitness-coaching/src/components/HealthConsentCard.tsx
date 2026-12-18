import type { ReactNode } from 'react'
import { Alert, StyleSheet } from 'react-native'

import { HealthConsentText } from '@/components/HealthConsentText'
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText } from '@/components/ui'
import { useMemberSession } from '@/lib/auth'
import { useHealthDataConsent } from '@/lib/queries'
import { dateText } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import type { Member } from '@/types/member'

/** The health-data consent: what it covers, whether it is given, and the one tap that gives or withdraws it. */
export function HealthConsentCard({ member }: { member: Member }) {
  const consent = useHealthDataConsent()
  const givenAt = member.healthDataConsentAt

  const withdraw = () =>
    Alert.alert(
      'Rızanı geri al',
      'Boy ve kilon profilinden silinir; ölçüm, fotoğraf ve durum bildirimi bölümleri kapanır. Koçuna, kayıtlı diğer sağlık verilerini silmesi için haber verilir.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Rızamı geri al', style: 'destructive', onPress: () => consent.mutate(false) },
      ],
    )

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.cardTitle}>Sağlık verisi rızası</Text>
      {givenAt ? (
        <>
          <Body muted>{dateText(givenAt)} tarihinde açık rıza verdin. İstediğin zaman geri alabilirsin.</Body>
          <Button label="Rızamı geri al" variant="secondary" onPress={withdraw} busy={consent.isPending} />
        </>
      ) : (
        <>
          <HealthConsentText />
          <Button label="Açık rıza veriyorum" onPress={() => consent.mutate(true)} busy={consent.isPending} />
        </>
      )}
      {consent.isError ? <ErrorText>{consent.error.message}</ErrorText> : null}
    </Card>
  )
}

/**
 * Health data (measurements, photos, food and cardio logs) is shown only to a member who gave the explicit consent
 * (KVKK m. 6); anyone else sees the consent card in its place, with the same one tap to give it.
 */
export function HealthGate({ children }: { children: ReactNode }) {
  const session = useMemberSession()
  if (!session) return null
  if (!session.member.healthDataConsentAt) return <HealthConsentCard member={session.member} />
  return <>{children}</>
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
})
