import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'

import { HealthConsentCard } from '@/components/HealthConsentCard'
import { LegalLinks } from '@/components/LegalLinks'
import { Notice } from '@/components/LogParts'
import { PushCard } from '@/components/PushCard'
import { StoryConsent } from '@/components/StoryConsent'
import { Text } from '@/components/Text'
import { Body, Button, Card, Checkbox, ErrorText, Eyebrow, Field, Row, Screen, Title } from '@/components/ui'
import { useAuth, useMemberSession } from '@/lib/auth'
import { passwordErrors, profileBody, profileFormOf, type PasswordForm, type ProfileErrors, type ProfileForm } from '@/lib/profile'
import { useChangePassword, useDeletionRequest, useSetReminders, useUpdateProfile } from '@/lib/queries'
import { dateText } from '@/lib/text'
import { colors, space } from '@/lib/theme'
import { PASSWORD_RULES_MESSAGE } from '@/shared/password'
import { formatMemberNumber, genderLabel, type Member } from '@/types/member'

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
      <ProfileCard member={member} />
      <PasswordCard member={member} />
      <RemindersCard member={member} />
      <PushCard role="member" />

      <HealthConsentCard member={member} />
      {/* Ölçümler shows it too; here it stays within reach after the health-data consent was withdrawn. */}
      {member.healthDataConsentAt ? null : <StoryConsent />}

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

/** The member's details, and the form to change what the member may change (age, phone, background, height, weight). */
function ProfileCard({ member }: { member: Member }) {
  const update = useUpdateProfile()
  const consented = Boolean(member.healthDataConsentAt)
  const [form, setForm] = useState<ProfileForm | null>(null)
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [saved, setSaved] = useState(false)
  const set = (patch: Partial<ProfileForm>) => setForm((current) => (current ? { ...current, ...patch } : current))

  if (!form) {
    return (
      <Card style={{ gap: space.md }}>
        <Text style={styles.cardTitle}>Bilgilerim</Text>
        <Row label="E-posta" value={member.email} />
        <Row label="Cinsiyet" value={genderLabel(member.gender)} />
        <Row label="Yaş" value={member.age != null ? String(member.age) : '—'} />
        <Row label="Telefon" value={member.phone || '—'} />
        {consented ? <Row label="Boy" value={member.heightCm === null ? '—' : `${member.heightCm} cm`} /> : null}
        {consented ? <Row label="Kilo" value={kgText(member.weightKg)} /> : null}
        {member.sportsBackground ? <Body muted>Spor geçmişi: {member.sportsBackground}</Body> : null}
        {saved ? <Notice tone="success">Bilgilerin kaydedildi.</Notice> : null}
        <Button
          label="Bilgilerimi düzenle"
          variant="secondary"
          onPress={() => {
            setSaved(false)
            setErrors({})
            setForm(profileFormOf(member))
          }}
        />
      </Card>
    )
  }

  const submit = () => {
    const result = profileBody(form, consented)
    setErrors(result.errors)
    if (!result.body) return
    update.mutate(result.body, {
      onSuccess: () => {
        setForm(null)
        setSaved(true)
      },
    })
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.cardTitle}>Bilgilerimi düzenle</Text>
      <Body muted>Ad, e-posta ve cinsiyet değişikliği için koçuna yaz.</Body>
      <Field label="Yaş" value={form.age} onChangeText={(age) => set({ age })} keyboardType="number-pad" error={errors.age} />
      <Field label="Telefon" value={form.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" maxLength={40} error={errors.phone} />
      {consented ? (
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Field label="Boy (cm)" value={form.heightCm} onChangeText={(heightCm) => set({ heightCm })} keyboardType="number-pad" error={errors.heightCm} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Kilo (kg)" value={form.weightKg} onChangeText={(weightKg) => set({ weightKg })} keyboardType="decimal-pad" error={errors.weightKg} />
          </View>
        </View>
      ) : null}
      <Field
        label="Spor geçmişi"
        value={form.sportsBackground}
        onChangeText={(sportsBackground) => set({ sportsBackground })}
        multiline
        maxLength={5000}
        error={errors.sportsBackground}
      />
      {update.isError ? <ErrorText>Kaydedilemedi: {update.error.message}</ErrorText> : null}
      <Button label="Kaydet" onPress={submit} busy={update.isPending} />
      <Button label="Vazgeç" variant="ghost" onPress={() => setForm(null)} />
    </Card>
  )
}

/** Setting a password (an account opened with a code has none) or changing it. */
function PasswordCard({ member }: { member: Member }) {
  const change = useChangePassword()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<PasswordForm>({ currentPassword: '', newPassword: '', newPasswordRepeat: '' })
  const [errors, setErrors] = useState<ReturnType<typeof passwordErrors>>({})
  const set = (patch: Partial<PasswordForm>) => setForm((current) => ({ ...current, ...patch }))

  const submit = () => {
    const found = passwordErrors(form, member.hasPassword)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    change.mutate(
      { currentPassword: form.currentPassword, newPassword: form.newPassword },
      {
        onSuccess: () => {
          setForm({ currentPassword: '', newPassword: '', newPasswordRepeat: '' })
          setOpen(false)
        },
      },
    )
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.cardTitle}>Şifre</Text>
      {change.isSuccess && !open ? <Notice tone="success">Şifren kaydedildi.</Notice> : null}
      {!open ? (
        <Button label={member.hasPassword ? 'Şifremi değiştir' : 'Şifre belirle'} variant="secondary" onPress={() => setOpen(true)} />
      ) : (
        <>
          {member.hasPassword ? (
            <Field
              label="Mevcut şifre"
              value={form.currentPassword}
              onChangeText={(currentPassword) => set({ currentPassword })}
              secureTextEntry
              autoComplete="current-password"
              error={errors.currentPassword}
            />
          ) : null}
          <Field
            label="Yeni şifre"
            value={form.newPassword}
            onChangeText={(newPassword) => set({ newPassword })}
            secureTextEntry
            autoComplete="new-password"
            error={errors.newPassword}
          />
          {errors.newPassword ? null : <Body muted>{PASSWORD_RULES_MESSAGE}</Body>}
          <Field
            label="Yeni şifre (tekrar)"
            value={form.newPasswordRepeat}
            onChangeText={(newPasswordRepeat) => set({ newPasswordRepeat })}
            secureTextEntry
            autoComplete="new-password"
            error={errors.newPasswordRepeat}
          />
          {change.isError ? <ErrorText>{change.error.message}</ErrorText> : null}
          <Button label="Kaydet" onPress={submit} busy={change.isPending} />
          <Button label="Vazgeç" variant="ghost" onPress={() => setOpen(false)} />
        </>
      )}
    </Card>
  )
}

/** The reminder e-mails (a missed workout, a monthly measurement); on by default. */
function RemindersCard({ member }: { member: Member }) {
  const reminders = useSetReminders()
  return (
    <Card style={{ gap: space.md }}>
      <Text style={styles.cardTitle}>Hatırlatmalar</Text>
      <Checkbox checked={member.remindersEnabled} onChange={(next) => reminders.mutate(next)}>
        <Body>Antrenman ve ölçü hatırlatmalarını e-postayla gönder</Body>
      </Checkbox>
      {reminders.isError ? <ErrorText>{reminders.error.message}</ErrorText> : null}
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
