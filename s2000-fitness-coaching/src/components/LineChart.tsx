import { useState } from 'react'
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Line, Polyline } from 'react-native-svg'

import { Text } from '@/components/Text'
import { dayText } from '@/lib/dates'
import type { Point } from '@/lib/studentData'
import { valueText } from '@/lib/studentData'
import { colors, space } from '@/lib/theme'

const HEIGHT = 140
const PAD = 8

/**
 * A figure over time, as the website's ProgressChart draws it: a line through the points on a time axis, with the
 * lowest and highest values and the first and last dates written under it. Takes the width it is given.
 */
export function LineChart({ points, unit, decimals }: { points: Point[]; unit: string; decimals: number }) {
  const [width, setWidth] = useState(0)
  const onLayout = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width))
  if (points.length === 0) return <Text style={styles.muted}>Bu değer için kayıt yok.</Text>
  const times = points.map((point) => Date.parse(point.date))
  const values = points.map((point) => point.value)
  const [t0, t1] = [Math.min(...times), Math.max(...times)]
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const x = (time: number) => (t1 === t0 ? width / 2 : PAD + ((time - t0) / (t1 - t0)) * (width - PAD * 2))
  const y = (value: number) => (high === low ? HEIGHT / 2 : PAD + (1 - (value - low) / (high - low)) * (HEIGHT - PAD * 2))
  const coords = points.map((point, index) => `${x(times[index])},${y(point.value)}`).join(' ')
  const suffix = unit ? ` ${unit}` : ''
  return (
    <View style={{ gap: space.xs }} onLayout={onLayout}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT} accessibilityLabel={`${points.length} kayıt; en düşük ${valueText(low, decimals)}${suffix}, en yüksek ${valueText(high, decimals)}${suffix}`}>
          <Line x1={0} x2={width} y1={y(low)} y2={y(low)} stroke={colors.border} strokeWidth={1} />
          <Line x1={0} x2={width} y1={y(high)} y2={y(high)} stroke={colors.border} strokeWidth={1} />
          {points.length > 1 ? <Polyline points={coords} fill="none" stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {points.map((point, index) => (
            <Circle key={`${point.date}-${index}`} cx={x(times[index])} cy={y(point.value)} r={points.length > 40 ? 1.5 : 3} fill={colors.primary} />
          ))}
        </Svg>
      ) : (
        <View style={{ height: HEIGHT }} />
      )}
      <View style={styles.row}>
        <Text style={styles.muted}>{dayText(points[0].date.slice(0, 10))}</Text>
        <Text style={styles.muted}>
          {valueText(low, decimals)} – {valueText(high, decimals)}
          {suffix}
        </Text>
        <Text style={styles.muted}>{dayText(points[points.length - 1].date.slice(0, 10))}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  muted: { color: colors.textMuted, fontSize: 11 },
})
