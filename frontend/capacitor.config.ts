import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The iOS app: the same React site, built with `npm run build:app` and carried inside the app (nothing is loaded from
 * the web but the API). See docs/mobil-uygulama.md for building, signing and sending it to TestFlight.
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
