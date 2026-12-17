import { useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'

import { HealthConsentText } from '@/components/HealthConsentText'
import { LegalLinks } from '@/components/LegalLinks'
import { Body, Button, Card, ErrorText, Eyebrow, Row, Screen, Title } from '@/components/ui'
import { useAuth, useMemberSession } from '@/lib/auth'
import { useDeletionRequest, useHealthDataConsent } from '@/lib/queries'
import { dateText } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { formatMemberNumber, type Member } from '@/types/member'

const kgText = (value: number | null) => (value === null ? '—' : `${String(value).replace('.', ',')} kg`)

/**
 * The member's profile, with what KVKK (m. 11) and Apple (5.1.1(v)) ask the app itself to offer: the health-data consent
 * given or taken back as easily, the legal texts, and starting the account's deletion.
 */
export default function MemberProfile() {
  const session = useMemberSession()
  const { signOut } = useAuth()
  if (!session) return null
  const { member } = session
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Profil</Eyebrow>
        <Title>{member.fullName}</Title>
        <Body muted>{formatMemberNumber(member.memberNumber)}</Body>
      </View>
      <Card style={{ gap: space.md }}>
        <Row label="E-posta" value={member.email} />
        <Row label="Boy" value={member.heightCm === null ? '—' : `${member.heightCm} cm`} />
        <Row label="Kilo" value={kgText(member.weightKg)} />
      </Card>

      <HealthConsentCard member={member} />

      <View style={{ gap: space.md }}>
        <Eyebrow muted>Kişisel verilerin</Eyebrow>
        <Body muted>
          Verilerinin bir kopyasını (ölçümler, kayıtlar, planlar) web sitesinde Profil → Verilerimi indir bölümünden
          alabilirsin. Haklarınla ilgili her şey Aydınlatma Metni'nde.
        </Body>
        <LegalLinks />
      </View>

      <AccountDeletionCard member={member} />

      <Button label="Çıkış yap" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  )
}

/** The health-data consent: what it covers, whether it is given, and the one tap that gives or withdraws it. */
function HealthConsentCard({ member }: { member: Member }) {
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
 * Starting the deletion of the account in the app (App Store guideline 5.1.1(v)). The coach deletes it, within 30 days,
 * and the screen says so; until then the request can be taken back.
 */
function AccountDeletionCard({ member }: { member: Member }) {
  const request = useDeletionRequest()
  const [error, setError] = useState<string | null>(null)
  const requestedAt = member.deletionRequestedAt ?? null

  const send = () =>
    Alert.alert(
      'Hesabını sil',
      'Hesabın ve tüm verilerin (ölçümler, fotoğraflar, planlar, mesajlar) en geç 30 gün içinde silinir. Bu geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Silme talebi gönder',
          style: 'destructive',
          onPress: () => request.mutate(true, { onError: (failure) => setError(failure.message) }),
        },
      ],
    )

  return (
    <Card style={[{ gap: space.md }, styles.danger]}>
      <Text style={styles.cardTitle}>Hesabı sil</Text>
      {requestedAt ? (
        <>
          <Body muted>
            {dateText(requestedAt)} tarihinde silme talebinde bulundun; hesabın ve verilerin en geç 30 gün içinde
            silinecek.
          </Body>
          <Button
            label="Vazgeçtim, talebi geri al"
            variant="ghost"
            onPress={() => request.mutate(false, { onError: (failure) => setError(failure.message) })}
            busy={request.isPending}
          />
        </>
      ) : (
        <>
          <Body muted>Hesabını ve tüm verilerini silmek istersen talebini buradan gönderirsin.</Body>
          <Button label="Hesabımı sil" variant="secondary" onPress={send} busy={request.isPending} />
        </>
      )}
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  cardTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  danger: { borderColor: colors.error },
})
