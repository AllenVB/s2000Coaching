import { visitSourceHeader } from '@/lib/analytics'
import { API_BASE_URL } from '@/lib/apiBase'

/**
 * A store build (see docs/mobil-uygulama-fizibilite.md) is built with VITE_CLIENT_VERSION set to its build number and
 * sends it on every request, so the server can turn away a build that is too old (426). The website sets nothing and
 * sends nothing: no extra header, no extra preflight.
 */
const CLIENT_VERSION = import.meta.env.VITE_CLIENT_VERSION as string | undefined
const versionHeader: Record<string, string> = CLIENT_VERSION ? { 'X-Client-Version': CLIENT_VERSION } : {}

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...versionHeader,
      ...(path === '/api/leads' || path === '/api/member/auth/register' ? visitSourceHeader() : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const message = body?.messages?.join(', ') ?? `İstek başarısız oldu (${response.status})`
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}

async function failureOf(response: Response): Promise<ApiError> {
  const body = await response.json().catch(() => null)
  return new ApiError(
    body?.messages?.join(', ') ?? `İstek başarısız oldu (${response.status})`,
    response.status,
  )
}

/**
 * Multipart upload. Deliberately does not go through `apiFetch`: that sets a JSON
 * content type, and a multipart body needs the browser to set its own header so the
 * boundary it generated is in it.
 */
export async function apiUpload<T>(
  path: string,
  body: FormData,
  headers: Record<string, string>,
  method: 'POST' | 'PUT' = 'POST',
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { method, headers: { ...versionHeader, ...headers }, body })
  if (!response.ok) {
    throw await failureOf(response)
  }
  return response.json() as Promise<T>
}

/**
 * Bytes rather than JSON — for images that need an Authorization header and so cannot be
 * loaded by pointing an `<img>` at the URL. The caller owns the returned object URL and
 * must revoke it, or the blob stays in memory for the life of the tab.
 */
/** A file the server builds for the signed-in person (a ZIP, a PDF), as a Blob. */
export async function apiFetchBlob(path: string, headers: Record<string, string>): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers })
  if (!response.ok) {
    throw await failureOf(response)
  }
  return response.blob()
}

export async function apiFetchObjectUrl(
  path: string,
  headers: Record<string, string>,
): Promise<string> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers })
  if (!response.ok) {
    throw await failureOf(response)
  }
  return URL.createObjectURL(await response.blob())
}
