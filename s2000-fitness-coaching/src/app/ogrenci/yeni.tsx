import { useQueryClient, useMutation } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Alert, View } from 'react-native'

import { ChipRow } from '@/components/LogParts'
import { Body, Button, Card, Chip, ErrorText, Field, Screen } from '@/components/ui'
import { useApi, useCoachSession } from '@/lib/auth'
import { EMPTY_STUDENT, inviteText, newStudentInput, type NewStudentDraft } from '@/lib/newStudent'
import { space } from '@/lib/theme'
import { GENDERS, genderLabel, type CreateMemberInput, type CreateMemberResponse } from '@/types/member'

/**
 * "Yeni öğrenci" (website: NewMemberPage): the student is created waiting for the 6-digit code mailed to them. No
 * height or weight: health data, which the student enters with the consent (the server refuses them here).
 */
export default function NewStudent() {
  const session = useCoachSession()
  const request = useApi()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<NewStudentDraft>(EMPTY_STUDENT)
  const [errors, setErrors] = useState<Partial<Record<keyof NewStudentDraft, string>>>({})
  const create = useMutation({
    mutationFn: (input: CreateMemberInput) => request<CreateMemberResponse>('/api/admin/members', { method: 'POST', body: input }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['coach', 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['coach', 'dashboard'] })
      if (!created) return
      router.replace(`/ogrenci/${created.member.id}`)
      Alert.alert('Öğrenci oluşturuldu', inviteText(created.inviteDelivery))
    },
  })
  if (!session) return null
  const set = (change: Partial<NewStudentDraft>) => setDraft((current) => ({ ...current, ...change }))

  const submit = () => {
    const result = newStudentInput(draft)
    if ('errors' in result) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    const { input } = result
    // Creating also mails the person a code, so nothing is sent until the coach confirms.
    Alert.alert(
      'Üye oluşturma onayı',
      [
        `E-posta: ${input.email}`,
        `Ad soyad: ${input.fullName}`,
        `Telefon: ${input.phone || '—'}`,
        `Cinsiyet: ${genderLabel(input.gender)}`,
        `Yaş: ${input.age ?? '—'}`,
        '',
        'Onayladığında bu adrese onay kodu içeren bir e-posta gönderilecek.',
      ].join('\n'),
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Evet, oluştur', onPress: () => create.mutate(input) },
      ],
    )
  }

  return (
    <Screen>
      <Body muted>Üye oluşturulduğunda e-posta adresine 6 haneli bir onay kodu gönderilir. Üyelik, bu kod doğrulandığında tamamlanır.</Body>
      <Body muted>Boy ve kilo sağlık verisidir; öğrenci sağlık verisi açık rızasını verince kendisi girer.</Body>
      <Card style={{ gap: space.md }}>
        <Field label="E-posta *" value={draft.email} onChangeText={(email) => set({ email })} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="off" placeholder="sporcu@example.com" />
        <Field label="Ad soyad *" value={draft.fullName} onChangeText={(fullName) => set({ fullName })} error={errors.fullName} autoComplete="off" />
        <Field label="Telefon" value={draft.phone} onChangeText={(phone) => set({ phone })} error={errors.phone} keyboardType="phone-pad" placeholder="+90 5XX XXX XX XX" />
        <ChipRow label="Cinsiyet">
          {GENDERS.map((entry) => (
            <Chip key={entry.value} label={entry.label} selected={draft.gender === entry.value} onPress={() => set({ gender: draft.gender === entry.value ? null : entry.value })} />
          ))}
        </ChipRow>
        <Field label="Yaş" value={draft.age} onChangeText={(age) => set({ age })} error={errors.age} keyboardType="number-pad" placeholder="28" maxLength={3} />
        <Field
          label="Spor geçmişi *"
          value={draft.sportsBackground}
          onChangeText={(sportsBackground) => set({ sportsBackground })}
          error={errors.sportsBackground}
          multiline
          maxLength={5000}
          placeholder="Kaç yıldır antrenman yapıyor, hangi branşlar, sakatlık geçmişi…"
        />
        {create.isError ? <ErrorText>{`Üye oluşturulamadı: ${create.error.message}`}</ErrorText> : null}
        <View>
          <Button label="Üyeyi oluştur" busy={create.isPending} onPress={submit} />
        </View>
      </Card>
    </Screen>
  )
}
