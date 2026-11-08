/** Where the server is. Its own file so that both the API client and the visit counter can read it without importing each other. */
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:7001'
