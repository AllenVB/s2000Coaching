import { useState } from 'react'
import { View } from 'react-native'

import { Notice } from '@/components/LogParts'
import { PushCard } from '@/components/PushCard'
import { Body, Button, Card, ErrorText, Eyebrow, Field } from '@/components/ui'
import { useAuth, useCoachSession } from '@/lib/auth'
import { useChangeCoachPassword, useSendTestMail } from '@/lib/siteQueries'
import { space } from '@/lib/theme'
import { isStrongPassword } from '@/shared/password'

/** The coach's password is held to a longer minimum than a member's, as on the website. */
const MIN_COACH_PASSWORD = 10

/** "Hesap" (website: AccountSection): the session, phone notifications, the password and a check that e-mail goes out. */
export function Account() {
  const session = useCoachSession()
  const { signOut } = useAuth()
  if (!session) return null
  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Eyebrow>Yönetim erişimi</Eyebrow>
        <Body>
          {session.coach.fullName} · {session.coach.email}
        </Body>
        <Body muted>
          Giriş koç hesabıyla yapılır; şifreler bcrypt ile özetlenerek saklanır. Çıkışta oturum sunucu tarafında da iptal edilir.
        </Body>
        <Button label="Oturumu kapat" variant="secondary" onPress={() => void signOut()} />
      </Card>
      <PushCard role="coach" />
      <PasswordCard />
      <MailCard />
    </View>
  )
}

function PasswordCard() {
  const change = useChangeCoachPassword()
  const { signOut } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = () => {
    setError(null)
    if (!isStrongPassword(next, MIN_COACH_PASSWORD)) {
      setError(`Yeni şifre en az ${MIN_COACH_PASSWORD} karakter olmalı; büyük harf, küçük harf, rakam ve özel karakter içermeli.`)
      return
    }
    if (next !== again) {
      setError('Yeni şifre ile tekrarı aynı değil.')
      return
    }
    change.mutate(
      { currentPassword: current, newPassword: next },
      {
        // Every session of the account is closed by the server, this phone's too.
        onSuccess: () => void signOut(),
        onError: (cause) => setError(cause.message || 'Şifre değiştirilemedi.'),
      },
    )
  }
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Şifre</Eyebrow>
      <Body muted>Şifreni değiştirdiğinde bu hesabın açık olan bütün oturumları kapanır; yeni şifrenle tekrar giriş yaparsın.</Body>
      <Field label="Mevcut şifre" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" autoCapitalize="none" />
      <Field label="Yeni şifre" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
      <Field label="Yeni şifre (tekrar)" value={again} onChangeText={setAgain} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
      <Body muted>En az {MIN_COACH_PASSWORD} karakter; büyük harf, küçük harf, rakam ve özel karakter.</Body>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Şifreyi değiştir" onPress={submit} busy={change.isPending} disabled={current === '' || next === ''} />
    </Card>
  )
}

function MailCard() {
  const test = useSendTestMail()
  const result = test.data
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>E-posta gönderimi</Eyebrow>
      <Body muted>
        Onay ve giriş kodları SMTP üzerinden gönderilir. Sunucuda MAIL_HOST tanımlı değilse kodlar yalnızca uygulama loguna yazılır ve
        üyelere e-posta ulaşmaz. Aynı adrese kod isteme sıklığı sınırlıdır: iki kod arasında en az bir dakika, saatte en fazla beş kod.
      </Body>
      <Body muted>Ayarların çalıştığını buradan gör: kendi adresine bir test e-postası gider.</Body>
      <Button label="Test e-postası gönder" variant="secondary" busy={test.isPending} onPress={() => test.mutate()} />
      {test.isError ? <ErrorText>{test.error.message}</ErrorText> : null}
      {result?.delivery === 'SENT' ? (
        <Notice tone="success">E-posta sunucuya iletildi: {result.to}. Gelen kutuna (ve spam klasörüne) bak; ulaştıysa ayarlar çalışıyor.</Notice>
      ) : null}
      {result?.delivery === 'NOT_CONFIGURED' ? <Notice tone="warning">Sunucuda e-posta tanımlı değil (MAIL_HOST boş); hiçbir e-posta gönderilmiyor.</Notice> : null}
      {result?.delivery === 'FAILED' ? (
        <ErrorText>
          Gönderilemedi.{result.detail ? ` ${result.detail}` : ''} Kullanıcı adı/parola, sunucu adı, port (MAIL_PORT) ve gerekiyorsa MAIL_STARTTLS / MAIL_SSL
          ayarlarını kontrol et.
        </ErrorText>
      ) : null}
    </Card>
  )
}
