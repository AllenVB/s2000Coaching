import { Redirect, router } from 'expo-router'
import { useState } from 'react'
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Checkbox, Chip, ErrorText, Eyebrow, Field, Screen, TextLink, Title } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { api } from '@/lib/client'
import { homeOf } from '@/lib/session'
import { EMPTY_SIGN_UP, validateSignUp, type SignUpErrors, type SignUpForm } from '@/lib/signUp'
import { colors, radius, space } from '@/lib/theme'
import { PASSWORD_RULES_MESSAGE } from '@/shared/password'
import { GENDERS, type MemberSession, type RegistrationResponse } from '@/types/member'

const openLegal = (slug: 'kvkk' | 'acik-riza' | 'kullanim-kosullari') => router.push({ pathname: '/yasal/[slug]', params: { slug } })

/**
 * Opening a member account in the app (POST /api/member/auth/register), then the e-mailed code when the server asks
 * for one. KVKK, and the Board's principle decision 2026/347:
 * - the privacy notice is shown as information, with no box to tick;
 * - the terms of use are the one box the account needs;
 * - the health-data consent is a box of its own, with its own text, and optional: height and weight are asked only
 *   once it is ticked, and the account opens without them.
 */
export default function SignUp() {
  const { session, signIn } = useAuth()
  const [form, setForm] = useState<SignUpForm>(EMPTY_SIGN_UP)
  const [errors, setErrors] = useState<SignUpErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)

  if (session) return <Redirect href={homeOf(session)} />

  const set = <K extends keyof SignUpForm>(key: K) => (value: SignUpForm[K]) => setForm((current) => ({ ...current, [key]: value }))

  const enter = async (result: MemberSession) => {
    await signIn({ role: 'member', ...result })
    router.replace('/uye')
  }

  const submit = async () => {
    const { errors: found, body } = validateSignUp(form)
    setErrors(found)
    if (!body) return
    setBusy(true)
    setFailure(null)
    try {
      const response = await api<RegistrationResponse>('/api/member/auth/register', { method: 'POST', body })
      if (response.session) await enter(response.session)
      else setPendingEmail(body.email)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Hesap açılamadı.')
    } finally {
      setBusy(false)
    }
  }

  if (pendingEmail) return <ConfirmCode email={pendingEmail} onSignedIn={enter} />

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ gap: space.xs, paddingTop: space.lg }}>
          <Eyebrow>Hesap aç</Eyebrow>
          <Title>Üye ol</Title>
          <Body muted>Bilgilerini gir; koçun planını bunlara göre hazırlar. Zaten hesabın varsa giriş yap.</Body>
        </View>

        <View style={styles.pair}>
          <View style={{ flex: 1 }}>
            <Field label="Ad" value={form.firstName} onChangeText={set('firstName')} autoComplete="given-name" textContentType="givenName" error={errors.firstName} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Soyad" value={form.lastName} onChangeText={set('lastName')} autoComplete="family-name" textContentType="familyName" error={errors.lastName} />
          </View>
        </View>
        <Field label="E-posta" value={form.email} onChangeText={set('email')} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" error={errors.email} />
        <Field label="Yaş" value={form.age} onChangeText={set('age')} keyboardType="number-pad" maxLength={3} error={errors.age} />
        <View style={{ gap: space.xs }}>
          <Text style={styles.label}>Cinsiyet</Text>
          <View style={styles.chips}>
            {GENDERS.map((gender) => (
              <Chip key={gender.value} label={gender.label} selected={form.gender === gender.value} onPress={() => set('gender')(gender.value)} />
            ))}
          </View>
          {errors.gender ? <Text style={styles.error}>{errors.gender}</Text> : null}
        </View>
        <Field
          label="Spor geçmişi"
          value={form.sportsBackground}
          onChangeText={set('sportsBackground')}
          placeholder="Ne kadar süredir, hangi sporları yapıyorsun? Yoksa “Yok” yaz."
          multiline
          error={errors.sportsBackground}
        />
        <Field label="Şifre" value={form.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={errors.password} />
        {errors.password ? null : <Text style={styles.hint}>{PASSWORD_RULES_MESSAGE}</Text>}
        <Field label="Şifre tekrar" value={form.passwordRepeat} onChangeText={set('passwordRepeat')} secureTextEntry autoComplete="new-password" textContentType="newPassword" error={errors.passwordRepeat} />

        <View style={styles.consentBox}>
          <Checkbox checked={form.healthDataConsent} onChange={set('healthDataConsent')}>
            <Text style={styles.consentText}>
              <Text style={styles.strong}>Sağlık verisi açık rızası (isteğe bağlı). </Text>
              Boy, kilo ve ölçülerimin, bana özel program hazırlanması ve ilerlememin takibi için işlenmesine{' '}
              <TextLink label="Açık Rıza Metni" onPress={() => openLegal('acik-riza')} /> kapsamında açık rıza veriyorum.
            </Text>
          </Checkbox>
          <Text style={styles.hint}>
            Vermezsen hesabın yine açılır; yalnızca ölçüm, fotoğraf ve durum bildirimi bölümleri kapalı kalır. Rızanı
            istediğin zaman Profil'den geri alabilirsin.
          </Text>
          {form.healthDataConsent ? (
            <View style={styles.pair}>
              <View style={{ flex: 1 }}>
                <Field label="Boy (cm)" value={form.heightCm} onChangeText={set('heightCm')} keyboardType="number-pad" maxLength={3} error={errors.heightCm} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Kilo (kg)" value={form.weightKg} onChangeText={set('weightKg')} keyboardType="decimal-pad" maxLength={5} error={errors.weightKg} />
              </View>
            </View>
          ) : null}
        </View>

        <Checkbox checked={form.acceptedTerms} onChange={set('acceptedTerms')} error={errors.acceptedTerms}>
          <Text style={styles.consentText}>
            <TextLink label="Kullanım Koşulları" onPress={() => openLegal('kullanim-kosullari')} />'nı okudum ve onaylıyorum.
          </Text>
        </Checkbox>
        <Text style={styles.hint}>
          Kişisel verilerinin nasıl işlendiğini <TextLink label="Aydınlatma Metni" onPress={() => openLegal('kvkk')} />'nde
          okuyabilirsin.
        </Text>

        {failure ? <ErrorText>{failure}</ErrorText> : null}
        <Button label="Hesap aç" onPress={() => void submit()} busy={busy} />
        <Button label="Zaten hesabım var, giriş yap" variant="ghost" onPress={() => router.replace('/giris')} />
      </Screen>
    </KeyboardAvoidingView>
  )
}

/** The account waits for the code the server mailed; entering it confirms the address and signs the member in. */
function ConfirmCode({ email, onSignedIn }: { email: string; onSignedIn: (session: MemberSession) => Promise<void> }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setError('E-postana gelen 6 haneli kodu yaz.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSignedIn(await api<MemberSession>('/api/member/auth/verify-code', { method: 'POST', body: { email, code: code.trim() } }))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Kod doğrulanamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <View style={{ gap: space.xs, paddingTop: space.xxl }}>
        <Eyebrow>Son adım</Eyebrow>
        <Title>E-postanı doğrula</Title>
        <Body muted>{email} adresine 6 haneli bir kod gönderdik. Kodu yazınca hesabın açılır.</Body>
      </View>
      <Field label="Kod" value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" textContentType="oneTimeCode" />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button label="Doğrula ve gir" onPress={() => void submit()} busy={busy} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  error: { color: colors.error, fontSize: 13 },
  hint: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  consentBox: { gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  consentText: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  strong: { color: colors.textPrimary, fontWeight: '800' },
})
