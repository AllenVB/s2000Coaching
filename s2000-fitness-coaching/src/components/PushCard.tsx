
import { Text } from '@/components/Text'
import { Body, Button, Card, ErrorText, Loading } from '@/components/ui'
import { usePushNotifications } from '@/lib/push'
import { colors, space } from '@/lib/theme'

/** "Telefon bildirimleri" in Profil, for a member and for the coach (the text says what each gets). */
export function PushCard({ role }: { role: 'member' | 'coach' }) {
  const push = usePushNotifications()
  const what =
    role === 'member'
      ? 'Koçunun mesajı, planındaki değişiklik ve randevu hatırlatmaları telefonuna gelsin.'
      : 'Öğrenci mesajı, form videosu ve randevular telefonuna gelsin.'
  return (
    <Card style={{ gap: space.md }}>
      <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '800' }}>Telefon bildirimleri</Text>
      <Body muted>{what} Bildirimde sağlık verisi yer almaz.</Body>
      {push.state === 'unavailable' ? <Body muted>Bildirimler mağazadan yüklenen uygulamada çalışır.</Body> : null}
      {push.state === 'off-on-server' ? <Body muted>Bildirimler şu an kapalı.</Body> : null}
      {push.loading && push.state !== 'unavailable' ? <Loading /> : null}
      {push.state === 'disabled' ? <Button label="Bildirimleri aç" onPress={() => push.enable.mutate()} busy={push.enable.isPending} /> : null}
      {push.state === 'enabled' ? (
        <>
          <Body>Bu telefonda bildirimler açık.</Body>
          <Button label="Bildirimleri kapat" variant="secondary" onPress={() => push.disable.mutate()} busy={push.disable.isPending} />
        </>
      ) : null}
      {push.enable.isError ? <ErrorText>{push.enable.error.message}</ErrorText> : null}
    </Card>
  )
}
