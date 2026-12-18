/**
 * app.json, plus Firebase's google-services.json for Android notifications. That file is not committed: on EAS it is
 * a file environment variable (GOOGLE_SERVICES_JSON, its path); without it the app builds and simply cannot be sent
 * notifications on Android (the server's `androidEnabled` then stays off as well).
 */
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
})
