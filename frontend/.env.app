# The iOS app build (npm run build:app): the app's pages are inside the phone, so the API is the live site's.
# VITE_CLIENT_VERSION is the build number sent as X-Client-Version; raise it with every store release, and the server's
# MIN_CLIENT_VERSION can then turn away builds too old for the current API (see docs/mobil-uygulama.md).
VITE_API_BASE_URL=https://s2000coaching.me
VITE_CLIENT_VERSION=1
