import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { PushListener } from '@/components/PushListener'
import { AuthProvider } from '@/lib/auth'
import { FONT_ASSETS } from '@/lib/fontAssets'
import { colors } from '@/lib/theme'

export default function RootLayout() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  )
  // The website's typefaces. Until they are in, nothing is drawn (a split second, from the app bundle); if they
  // cannot be loaded the app goes on with the phone's own font rather than stay blank.
  const [fontsLoaded, fontError] = useFonts(FONT_ASSETS)
  if (!fontsLoaded && !fontError) return null
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="light" />
          <PushListener />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.canvas },
              headerStyle: { backgroundColor: colors.canvas },
              headerTintColor: colors.textPrimary,
              headerTitleStyle: { fontFamily: 'BricolageGrotesque_700Bold' },
            }}
          >
            <Stack.Screen name="antrenman/[dayId]" options={{ headerShown: true, title: 'Antrenman', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="yasal/[slug]" options={{ headerShown: true, title: 'Yasal', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="program/[planId]" options={{ headerShown: true, title: 'Program', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="gir/[tur]" options={{ headerShown: true, title: 'Gir', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="gecmis/[tur]" options={{ headerShown: true, title: 'Geçmiş', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="ogrenci/[id]" options={{ headerShown: true, title: 'Öğrenci', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="ogrenci/yeni" options={{ headerShown: true, title: 'Yeni öğrenci', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="bildirimler" options={{ headerShown: true, title: 'Bildirimler', headerBackTitle: 'Geri' }} />
            <Stack.Screen name="giris" options={{ headerShown: true, title: '', headerBackTitle: 'Geri', headerTransparent: true }} />
            <Stack.Screen name="kayit" options={{ headerShown: true, title: '', headerBackTitle: 'Geri', headerTransparent: true }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
