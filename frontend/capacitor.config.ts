import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The iOS and Android apps: the same React site, built with `npm run build:app` and carried inside the app (nothing is
 * loaded from the web but the API). See docs/mobil-uygulama.md for building, signing and publishing (TestFlight, Google
 * Play). The app calls the API from capacitor://localhost (iOS) or https://localhost (Android); both are in the
 * backend's app-origins.
 */
const config: CapacitorConfig = {
  appId: 'me.s2000coaching.app',
  // The name under the icon on the home screen; iOS cuts anything much longer than this.
  appName: 'S. Emre ARLI',
  webDir: 'dist',
  backgroundColor: '#0a0807',
  ios: {
    // The pages pad themselves for the notch and the home bar (env(safe-area-inset-*)), so the web view fills the screen.
    contentInset: 'never',
    backgroundColor: '#0a0807',
  },
  android: {
    backgroundColor: '#0a0807',
    // Only https from inside the app; the site never needs plain http.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 400,
      backgroundColor: '#0a0807',
      showSpinner: false,
    },
    Keyboard: {
      // The page shrinks to the space above the keyboard, so the field being typed in stays in view.
      resize: 'native',
      resizeOnFullScreen: true,
    },
    PushNotifications: {
      // A notification that arrives while the app is open is still shown, as on the lock screen.
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
}

export default config
