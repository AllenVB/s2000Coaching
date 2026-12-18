import Svg, { Circle, Path } from 'react-native-svg'

/** The website's line icons (frontend/src/components/ui/icons.tsx), drawn the same way: 24×24, round ends. */
export interface IconProps {
  color: string
  size?: number
}

const line = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function HomeIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M3 10.5 12 3l9 7.5" {...line} />
      <Path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" {...line} />
    </Svg>
  )
}

export function DumbbellIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" {...line} />
    </Svg>
  )
}

export function ChartIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M4 20V4" {...line} />
      <Path d="M4 20h16" {...line} />
      <Path d="M8 16v-4M12 16V8M16 16v-6" {...line} />
    </Svg>
  )
}

export function ChatIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M20 12c0 3.9-3.6 7-8 7a9 9 0 0 1-2.6-.4L5 20l1.2-3.3A6.6 6.6 0 0 1 4 12c0-3.9 3.6-7 8-7s8 3.1 8 7Z" {...line} />
    </Svg>
  )
}

export function UserIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Circle cx="12" cy="8" r="3.5" />
      <Path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" {...line} />
    </Svg>
  )
}

export function UsersIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Circle cx="9" cy="8" r="3.2" />
      <Path d="M3 19c0-3 2.7-5 6-5s6 2 6 5" {...line} />
      <Path d="M16 5.5a3.2 3.2 0 0 1 0 6.3M17.5 14.5c2.1.6 3.5 2.2 3.5 4.5" {...line} />
    </Svg>
  )
}

export function GlobeIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z" {...line} />
    </Svg>
  )
}

export function BellIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8}>
      <Path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15L18 15.5Z" {...line} />
      <Path d="M10 18a2 2 0 0 0 4 0" {...line} />
    </Svg>
  )
}

export function MoreIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx="5" cy="12" r="1.4" fill={color} />
      <Circle cx="12" cy="12" r="1.4" fill={color} />
      <Circle cx="19" cy="12" r="1.4" fill={color} />
    </Svg>
  )
}

export function CalculatorIcon({ color, size = 20 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      <Path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" {...line} />
      <Path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01" {...line} />
    </Svg>
  )
}
