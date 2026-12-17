import { router } from 'expo-router'
import { Alert } from 'react-native'

/**
 * Everything in the app can be looked at without an account; changing anything needs one. Called when a visitor
 * taps something that would save: it says why and offers sign-in or sign-up.
 */
export function askForAccount(what: string) {
  Alert.alert('Hesap gerekiyor', `${what} için giriş yapman ya da hesap açman gerekiyor. Hesapsız her şeye göz atabilirsin.`, [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Giriş yap', onPress: () => router.push('/giris') },
    { text: 'Hesap aç', onPress: () => router.push('/kayit') },
  ])
}
