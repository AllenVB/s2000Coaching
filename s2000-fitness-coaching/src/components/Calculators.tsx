import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Text } from '@/components/Text'
import { Body, Card, Chip, Eyebrow, Field, Screen, Segmented, Title } from '@/components/ui'
import { colors, radius, space } from '@/lib/theme'
import {
  BODY_LIMITS,
  bodyMassIndex,
  ONE_REP_MAX_LIMITS,
  oneRepMax,
  PERCENT_TABLE,
  PROTEIN_GOALS,
  proteinRange,
} from '@/shared/calculators'

type Tool = '1rm' | 'protein' | 'bmi'

/** "84,5" → 84.5; empty or not a number → null. */
function numberOf(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || Number.isNaN(value) ? null : value
}

function within(value: number | null, limits: { min: number; max: number }): value is number {
  return value !== null && value >= limits.min && value <= limits.max
}

const kg = (value: number) => `${(Math.round(value * 2) / 2).toLocaleString('tr-TR')} kg`

/**
 * The website's calculators (frontend/src/lib/calculators.ts, the same formulas), open to everyone. What is typed
 * stays on the phone: nothing is saved or sent anywhere.
 */
export function Calculators() {
  const [tool, setTool] = useState<Tool>('1rm')
  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <Eyebrow>Hesaplayıcılar</Eyebrow>
        <Title>Hızlı hesapla</Title>
        <Body muted>Yazdıkların yalnızca bu telefonda hesaplanır; kaydedilmez, hiçbir yere gönderilmez.</Body>
      </View>
      <Segmented
        options={[
          { value: '1rm', label: '1 Tekrar' },
          { value: 'protein', label: 'Protein' },
          { value: 'bmi', label: 'VKİ' },
        ]}
        value={tool}
        onChange={setTool}
      />
      {tool === '1rm' ? <OneRepMaxTool /> : null}
      {tool === 'protein' ? <ProteinTool /> : null}
      {tool === 'bmi' ? <BodyMassTool /> : null}
      <Body muted>Sonuçlar ders kitabı formülleridir; bir başlangıç noktasıdır, kişisel tavsiye değildir.</Body>
    </Screen>
  )
}

function OneRepMaxTool() {
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')
  const w = numberOf(weight)
  const r = numberOf(reps)
  const ok = within(w, ONE_REP_MAX_LIMITS.weight) && within(r, ONE_REP_MAX_LIMITS.reps) && Number.isInteger(r)
  const result = ok ? oneRepMax(w, r) : null
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <Field label="Kaldırdığın ağırlık (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Tekrar (1–12)" value={reps} onChangeText={setReps} keyboardType="number-pad" />
        </View>
      </View>
      {result ? (
        <Card style={{ gap: space.md }}>
          <Result label="Tahmini 1 tekrar maksimum" value={kg(result.estimate)} />
          <View style={styles.table}>
            {PERCENT_TABLE.map((row, index) => (
              <View key={row.percent} style={[styles.tableRow, index > 0 && styles.tableDivider]}>
                <Text style={styles.cellStrong}>%{row.percent}</Text>
                <Text style={styles.cell}>{kg((result.estimate * row.percent) / 100)}</Text>
                <Text style={styles.cellMuted}>{row.reps} tekrar</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}
    </View>
  )
}

function ProteinTool() {
  const [weight, setWeight] = useState('')
  const [goal, setGoal] = useState<string>(PROTEIN_GOALS[2]?.value ?? 'muscle')
  const w = numberOf(weight)
  const chosen = PROTEIN_GOALS.find((entry) => entry.value === goal) ?? PROTEIN_GOALS[0]
  const range = chosen && within(w, BODY_LIMITS.weight) ? proteinRange(w, chosen) : null
  return (
    <View style={{ gap: space.md }}>
      <Field label="Kilon (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
      <View style={styles.chips}>
        {PROTEIN_GOALS.map((entry) => (
          <Chip key={entry.value} label={entry.label} selected={entry.value === goal} onPress={() => setGoal(entry.value)} />
        ))}
      </View>
      {range && chosen ? (
        <Card style={{ gap: space.sm }}>
          <Result label="Günlük protein" value={`${range.lowG}–${range.highG} g`} />
          <Body muted>{chosen.note}</Body>
        </Card>
      ) : null}
    </View>
  )
}

function BodyMassTool() {
  const [height, setHeight] = useState('')
  const [weight, setWeight] = useState('')
  const h = numberOf(height)
  const w = numberOf(weight)
  const result = within(h, BODY_LIMITS.height) && within(w, BODY_LIMITS.weight) ? bodyMassIndex(h, w) : null
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.pair}>
        <View style={{ flex: 1 }}>
          <Field label="Boy (cm)" value={height} onChangeText={setHeight} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Kilo (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" />
        </View>
      </View>
      {result ? (
        <Card style={{ gap: space.sm }}>
          <Result label="Vücut kitle indeksi" value={`${result.value.toFixed(1).replace('.', ',')} · ${result.category}`} />
          <Body muted>
            Bu boy için "normal" aralık {kg(result.healthyRangeKg[0])} – {kg(result.healthyRangeKg[1])}. VKİ kası yağdan
            ayırmaz; kaslı biri "fazla kilolu" görünebilir.
          </Body>
        </Card>
      ) : null}
    </View>
  )
}

function Result({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.resultLabel}>{label}</Text>
      <Text style={styles.resultValue}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  resultLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  resultValue: { color: colors.primary, fontSize: 26, fontWeight: '900' },
  table: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, paddingVertical: 10, backgroundColor: colors.surfaceElevated },
  tableDivider: { borderTopColor: colors.border, borderTopWidth: 1 },
  cellStrong: { width: 56, color: colors.textPrimary, fontWeight: '800' },
  cell: { flex: 1, color: colors.textPrimary, fontWeight: '700' },
  cellMuted: { color: colors.textSecondary, fontSize: 13 },
})
