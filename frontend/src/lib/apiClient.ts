/**
 * apiClient — authenticated fetch wrapper
 *
 * Attaches the in-memory access token to every request.
 * On 401 expired_token: attempts one silent refresh, then retries.
 * On second 401: clears auth state and redirects to /login.
 *
 * Token is injected by AuthContext via setApiToken() / clearApiToken().
 * No React hooks are called here — this module is safe to import anywhere.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

// ── Token store (written by AuthContext) ─────────────────────────────────────
let _accessToken: string | null = null
let _refreshTokenFn: (() => Promise<string | null>) | null = null
let _logoutFn: (() => Promise<void>) | null = null

export function setApiToken(token: string | null) {
  _accessToken = token
}

export function setApiRefreshFn(fn: () => Promise<string | null>) {
  _refreshTokenFn = fn
}

export function setApiLogoutFn(fn: () => Promise<void>) {
  _logoutFn = fn
}

// ── Core client ───────────────────────────────────────────────────────────────

interface FetchOptions extends RequestInit {
  skipAuth?: boolean
  _isRetry?: boolean
}

export async function apiClient<T = any>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { skipAuth = false, _isRetry = false, ...fetchOptions } = options

  const headers: Record<string, string> = {}

  // Copy any provided headers
  if (fetchOptions.headers) {
    const provided = fetchOptions.headers as Record<string, string>
    Object.assign(headers, provided)
  }

  if (!skipAuth && _accessToken) {
    headers["Authorization"] = `Bearer ${_accessToken}`
  }

  // Auto-serialize JSON bodies
  if (
    fetchOptions.body &&
    typeof fetchOptions.body === "object" &&
    !(fetchOptions.body instanceof FormData)
  ) {
    headers["Content-Type"] = "application/json"
    fetchOptions.body = JSON.stringify(fetchOptions.body)
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...fetchOptions,
    headers,
    credentials: "include",
  })

  // Handle 401 with one refresh attempt
  if (response.status === 401 && !skipAuth && !_isRetry) {
    let errorBody: any = {}
    try { errorBody = await response.json() } catch { /* ignore */ }

    if (errorBody?.detail?.error === "expired_token" || errorBody?.error === "expired_token") {
      const newToken = _refreshTokenFn ? await _refreshTokenFn() : null
      if (newToken) {
        // Retry with new token
        return apiClient<T>(endpoint, { ...options, _isRetry: true })
      }
    }

    // Refresh failed or non-expiry 401 — log out and redirect
    if (_logoutFn) {
      await _logoutFn()
    }
    if (typeof window !== "undefined") {
      window.location.href = "/login"
    }
    throw new Error("Session expired. Please log in again.")
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Request failed" }))
    throw new Error(error.detail?.message || error.detail || `Request failed (${response.status})`)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json()
}

// ── Convenience helpers ──────────────────────────────────────────────────────

export const api = {
  get: <T>(url: string, opts?: FetchOptions) =>
    apiClient<T>(url, { ...opts, method: "GET" }),

  post: <T>(url: string, body?: any, opts?: FetchOptions) =>
    apiClient<T>(url, { ...opts, method: "POST", body }),

  put: <T>(url: string, body?: any, opts?: FetchOptions) =>
    apiClient<T>(url, { ...opts, method: "PUT", body }),

  delete: <T>(url: string, opts?: FetchOptions) =>
    apiClient<T>(url, { ...opts, method: "DELETE" }),
}
