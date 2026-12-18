import { router } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { DayList } from '@/components/DayList'
import { LinkRow, openLog, type LogKind } from '@/components/LogParts'
import { CardioPlanView, NutritionPlanView } from '@/components/PlanViews'
import { Text } from '@/components/Text'
import { Body, Button, Empty, ErrorText, Eyebrow, Loading, Segmented, Title } from '@/components/ui'
import { useCardioPlan, useNutritionPlan, useTrainingPlan } from '@/lib/queries'
import { colors, space } from '@/lib/theme'

type Tab = LogKind

/** The button above each plan opens that kind's entry for today, as the website's "+" does. */
const ENTRY_LABEL: Record<Tab, string> = { antrenman: 'Antrenmanı gir', beslenme: 'Beslenmeyi gir', kardiyo: 'Adım ve kardiyo gir' }
const HISTORY_HINT: Record<Tab, string> = {
  antrenman: 'Antrenmanların, rekorların',
  beslenme: 'Girdiğin günler',
  kardiyo: 'Adım ve kardiyo günlerin',
}

/** "Planlarım": the training, nutrition and cardio plans the coach assigned. Pull down to refresh. */
export default function MyPlans() {
  const [tab, setTab] = useState<Tab>('antrenman')
  const training = useTrainingPlan()
  const nutrition = useNutritionPlan()
  const cardio = useCardioPlan()
  const refreshing = training.isRefetching || nutrition.isRefetching || cardio.isRefetching

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            tintColor={colors.primary}
            refreshing={refreshing}
            onRefresh={() => {
              void training.refetch()
              void nutrition.refetch()
              void cardio.refetch()
            }}
          />
        }
      >
        <View style={{ gap: space.xs }}>
          <Eyebrow>Planlarım</Eyebrow>
          <Title>Antrenman, beslenme, kardiyo</Title>
        </View>
        <Segmented
          options={[
            { value: 'antrenman', label: 'Antrenman' },
            { value: 'beslenme', label: 'Beslenme' },
            { value: 'kardiyo', label: 'Kardiyo' },
          ]}
          value={tab}
          onChange={setTab}
        />
        <Button label={ENTRY_LABEL[tab]} onPress={() => openLog('gir', tab)} />
        {tab === 'antrenman' ? <TrainingTab query={training} /> : null}
        {tab === 'beslenme' ? <NutritionTab query={nutrition} /> : null}
        {tab === 'kardiyo' ? <CardioTab query={cardio} /> : null}
        <View style={{ gap: space.md }}>
          <LinkRow label="Geçmiş verilerim" hint={HISTORY_HINT[tab]} onPress={() => openLog('gecmis', tab)} />
          {tab === 'antrenman' ? (
            <LinkRow label="Kendi programlarım" hint="Kendi antrenman programını kur" onPress={() => router.push('/uye/program')} />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

function TrainingTab({ query }: { query: ReturnType<typeof useTrainingPlan> }) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  const plan = query.data
  if (!plan) return <Empty title="Antrenman programın hazırlanıyor">Koçun programını yüklediğinde günler burada görünecek.</Empty>
  const days = plan.days
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.xs }}>
        <Text style={styles.planName}>{plan.name}</Text>
        {plan.note ? <Body muted>{plan.note}</Body> : null}
      </View>
      <DayList days={days} />
      {days.length === 0 ? <Empty title="Henüz gün eklenmedi">Koçun bu plana gün eklediğinde burada görünür.</Empty> : null}
    </View>
  )
}

function NutritionTab({ query }: { query: ReturnType<typeof useNutritionPlan> }) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  if (!query.data) return <Empty title="Beslenme programın hazırlanıyor">Koçun programını yüklediğinde öğünlerin burada görünecek.</Empty>
  return <NutritionPlanView plan={query.data} />
}

function CardioTab({ query }: { query: ReturnType<typeof useCardioPlan> }) {
  if (query.isLoading) return <Loading />
  if (query.isError) return <ErrorText>{query.error.message}</ErrorText>
  if (!query.data) return <Empty title="Kardiyo planın hazırlanıyor">Koçun kardiyo planını eklediğinde seanslar burada görünecek.</Empty>
  return <CardioPlanView plan={query.data} />
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  planName: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
})
