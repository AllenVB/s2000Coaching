import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Button, Card, Empty, ErrorText, Eyebrow, Field, Loading, Screen, Title } from '@/components/ui'
import { daySummary } from '@/lib/plan'
import { useOwnPlanChange, useOwnPlans } from '@/lib/queries'
import { colors, radius, space } from '@/lib/theme'
import type { TrainingPlan } from '@/types/training'

/** The member's own programmes, next to the coach's plan: listed here, built and changed on the programme screen. */
export default function OwnPrograms() {
  const plans = useOwnPlans()
  const change = useOwnPlanChange()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)

  const create = () => {
    if (!name.trim()) {
      setError('Programına bir ad ver.')
      return
    }
    setError(null)
    change.mutate(
      { path: '/api/member/own-training-plans', method: 'POST', body: { name: name.trim() } },
      {
        onSuccess: (plan) => {
          setName('')
          if (plan) router.push({ pathname: '/program/[planId]', params: { planId: plan.id } })
        },
        onError: (failure) => setError(failure.message),
      },
    )
  }

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Program oluştur</Eyebrow>
        <Title>Kendi programların</Title>
        <Body muted>Koçunun planı Planlarım'da. Burada hareket kütüphanesinden kendi programını kurarsın.</Body>
      </View>
      <Card style={{ gap: space.md }}>
        <Field label="Yeni programın adı" value={name} onChangeText={setName} placeholder="ör. Ev antrenmanı" maxLength={120} />
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button label="Program oluştur" onPress={create} busy={change.isPending} />
      </Card>
      {plans.isLoading ? <Loading /> : null}
      {plans.isError ? <ErrorText>{plans.error.message}</ErrorText> : null}
      {plans.data && plans.data.length === 0 ? <Empty title="Henüz kendi programın yok">Bir ad yaz ve oluştur.</Empty> : null}
      {plans.data?.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
    </Screen>
  )
}

function PlanCard({ plan }: { plan: TrainingPlan }) {
  const exercises = plan.days.reduce((total, day) => total + day.exercises.length, 0)
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/program/[planId]', params: { planId: plan.id } })}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name}>{plan.name}</Text>
        <Text style={styles.muted}>
          {plan.days.length} gün · {exercises} hareket
          {plan.days[0] ? ` · ${daySummary(plan.days[0])}` : ''}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
  },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
  muted: { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  chevron: { color: colors.textMuted, fontSize: 26, fontWeight: '300' },
})
