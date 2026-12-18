import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, StyleSheet, View } from 'react-native'

import { ChipRow, Notice } from '@/components/LogParts'
import { Text } from '@/components/Text'
import { Body, Button, Card, Chip, ErrorText, Eyebrow, Field, Loading } from '@/components/ui'
import {
  useCompleteRegistration,
  useDeleteStudent,
  useResendCode,
  useSetStudentPassword,
  useStudentQuestionnaire,
  useUpdateStudent,
} from '@/lib/coachQueries'
import { dayText } from '@/lib/dates'
import { studentBody, studentFormOf, type StudentErrors, type StudentForm } from '@/lib/profile'
import { colors, space } from '@/lib/theme'
import { isStrongPassword, PASSWORD_RULES_MESSAGE } from '@/shared/password'
import { GENDERS, type Member } from '@/types/member'
import { EQUIPMENT, GOALS } from '@/types/questionnaire'

/**
 * "Bilgiler" (website: MemberProfileTab): the student's details, the registration code while the account waits for it,
 * a password the coach sets, the starting questionnaire, and deleting the account. Orders and memberships stay on the
 * website (no purchases or prices in the store app).
 */
export function StudentDetails({ member }: { member: Member }) {
  return (
    <View style={{ gap: space.lg }}>
      {member.status === 'PENDING_VERIFICATION' ? <PendingVerification memberId={member.id} /> : null}
      <DetailsForm member={member} />
      <Questionnaire memberId={member.id} />
      <SetPassword memberId={member.id} hasPassword={Boolean(member.hasPassword)} />
      <DeleteStudent member={member} />
    </View>
  )
}

function DetailsForm({ member }: { member: Member }) {
  const update = useUpdateStudent(member.id)
  const consented = Boolean(member.healthDataConsentAt)
  const [form, setForm] = useState<StudentForm>(() => studentFormOf(member))
  const [errors, setErrors] = useState<StudentErrors>({})
  const [saved, setSaved] = useState(false)
  const set = (patch: Partial<StudentForm>) => {
    setSaved(false)
    setForm((current) => ({ ...current, ...patch }))
  }
  const submit = () => {
    const result = studentBody(form, consented)
    setErrors(result.errors)
    if (result.body) update.mutate(result.body, { onSuccess: () => setSaved(true) })
  }
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Bilgiler</Eyebrow>
      <Field label="Ad soyad *" value={form.fullName} onChangeText={(fullName) => set({ fullName })} maxLength={160} error={errors.fullName} />
      <Field
        label="E-posta *"
        value={form.email}
        onChangeText={(email) => set({ email })}
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={255}
        error={errors.email}
      />
      <ChipRow label="Cinsiyet">
        {[{ value: '' as const, label: 'Belirtilmedi' }, ...GENDERS].map((gender) => (
          <Chip key={gender.value || 'none'} label={gender.label} selected={form.gender === gender.value} onPress={() => set({ gender: gender.value })} />
        ))}
      </ChipRow>
      <Field label="Yaş" value={form.age} onChangeText={(age) => set({ age })} keyboardType="number-pad" error={errors.age} />
      <Field label="Telefon" value={form.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" maxLength={40} error={errors.phone} />
      {consented ? (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Boy (cm)" value={form.heightCm} onChangeText={(heightCm) => set({ heightCm })} keyboardType="number-pad" error={errors.heightCm} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Kilo (kg)" value={form.weightKg} onChangeText={(weightKg) => set({ weightKg })} keyboardType="decimal-pad" error={errors.weightKg} />
          </View>
        </View>
      ) : (
        <Body muted>Boy ve kilo sağlık verisidir; öğrenci açık rıza vermediği için tutulmaz.</Body>
      )}
      <Field
        label="Spor geçmişi *"
        value={form.sportsBackground}
        onChangeText={(sportsBackground) => set({ sportsBackground })}
        multiline
        maxLength={5000}
        error={errors.sportsBackground}
      />
      {update.isError ? <ErrorText>Kaydedilemedi: {update.error.message}</ErrorText> : null}
      {saved ? <Notice tone="success">Bilgiler kaydedildi.</Notice> : null}
      <Button label="Kaydet" onPress={submit} busy={update.isPending} />
    </Card>
  )
}

/** Shown until the code mailed at registration is confirmed. */
function PendingVerification({ memberId }: { memberId: string }) {
  const complete = useCompleteRegistration(memberId)
  const resend = useResendCode(memberId)
  const [code, setCode] = useState('')
  return (
    <Card style={{ gap: space.md, borderColor: colors.warning }}>
      <Eyebrow>Üyelik onayı bekleniyor</Eyebrow>
      <Body muted>Öğrenci e-postasına giden kodu henüz girmedi. Kodu sana ilettiyse buradan onaylayabilir ya da yeni kod gönderebilirsin.</Body>
      <Field label="Onay kodu" value={code} onChangeText={setCode} keyboardType="number-pad" autoCapitalize="none" maxLength={12} />
      {complete.isError ? <ErrorText>{complete.error.message}</ErrorText> : null}
      <Button label="Üyeliği onayla" busy={complete.isPending} disabled={code.trim() === ''} onPress={() => complete.mutate(code.trim(), { onSuccess: () => setCode('') })} />
      <Button label="Yeni kod gönder" variant="secondary" busy={resend.isPending} onPress={() => resend.mutate()} />
      {resend.isSuccess ? <Notice tone="success">Yeni kod öğrencinin e-postasına gönderildi.</Notice> : null}
      {resend.isError ? <ErrorText>{resend.error.message}</ErrorText> : null}
    </Card>
  )
}

function Questionnaire({ memberId }: { memberId: string }) {
  const questionnaire = useStudentQuestionnaire(memberId)
  if (questionnaire.isLoading) return <Loading />
  if (questionnaire.isError) return <ErrorText>{questionnaire.error.message}</ErrorText>
  const data = questionnaire.data
  if (!data) return null
  const answers = data.answers
  return (
    <Card style={{ gap: space.sm }}>
      <Eyebrow>Başlangıç anketi</Eyebrow>
      {!answers ? (
        <Body muted>Öğrenci anketi henüz doldurmadı.</Body>
      ) : (
        <>
          {answers.needsMedicalClearance ? (
            <Text style={[styles.text, { color: colors.warning, fontWeight: '800' }]}>Hazırlık sorularından en az birine "evet" dedi: doktor onayı iste.</Text>
          ) : null}
          <Text style={styles.text}>Hedef: {GOALS.find((goal) => goal.value === answers.goal)?.label ?? answers.goal}</Text>
          <Text style={styles.text}>Haftada {answers.trainingDaysPerWeek} gün · {EQUIPMENT.find((entry) => entry.value === answers.equipment)?.label ?? answers.equipment}</Text>
          {answers.injuries ? <Text style={styles.text}>Sakatlık / ağrı: {answers.injuries}</Text> : null}
          {data.questions.map((question, index) => (
            <Text key={question} style={styles.small}>
              {answers.parq[index] ? 'Evet' : 'Hayır'} — {question}
            </Text>
          ))}
          <Text style={styles.small}>Doldurma: {dayText(answers.completedAt.slice(0, 10))}</Text>
        </>
      )}
    </Card>
  )
}

/** A password the coach sets for the student (signs the student out everywhere). */
function SetPassword({ memberId, hasPassword }: { memberId: string; hasPassword: boolean }) {
  const setPassword = useSetStudentPassword(memberId)
  const [value, setValue] = useState('')
  return (
    <Card style={{ gap: space.md }}>
      <Eyebrow>Şifre</Eyebrow>
      <Body muted>{hasPassword ? 'Öğrencinin şifresi var. Yeni şifre belirlersen bütün oturumları kapanır.' : 'Öğrencinin henüz şifresi yok; kodla giriş yapıyor.'}</Body>
      <Field label="Yeni şifre" value={value} onChangeText={setValue} secureTextEntry autoComplete="new-password" autoCapitalize="none" />
      <Body muted>{PASSWORD_RULES_MESSAGE}</Body>
      {setPassword.isError ? <ErrorText>{setPassword.error.message}</ErrorText> : null}
      {setPassword.isSuccess ? <Notice tone="success">Şifre belirlendi; öğrencinin oturumları kapandı.</Notice> : null}
      <Button
        label="Şifreyi belirle"
        variant="secondary"
        busy={setPassword.isPending}
        disabled={!isStrongPassword(value)}
        onPress={() => setPassword.mutate(value, { onSuccess: () => setValue('') })}
      />
    </Card>
  )
}

function DeleteStudent({ member }: { member: Member }) {
  const remove = useDeleteStudent()
  return (
    <Card style={{ gap: space.md, borderColor: colors.error }}>
      <Eyebrow>Hesabı sil</Eyebrow>
      <Body muted>Öğrencinin hesabı silinir. Bu işlem geri alınamaz.</Body>
      {remove.isError ? <ErrorText>{remove.error.message}</ErrorText> : null}
      <Button
        label="Öğrenciyi sil"
        variant="secondary"
        busy={remove.isPending}
        onPress={() =>
          Alert.alert('Öğrenciyi sil', `${member.fullName} (${member.email}) silinsin mi? Bu işlem geri alınamaz.`, [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Evet, sil', style: 'destructive', onPress: () => remove.mutate(member.id, { onSuccess: () => router.replace('/koc/ogrenciler') }) },
          ])
        }
      />
    </Card>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  text: { color: colors.textPrimary, fontSize: 14, lineHeight: 20 },
  small: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
})
