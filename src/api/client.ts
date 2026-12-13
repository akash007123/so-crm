// Configurable API base URL — defaults to '/api/v1' (same-origin preview)
// Set VITE_API_BASE_URL=http://localhost:5000/api/v1 to target the standalone MongoDB backend
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

// In-memory access token store (never written to localStorage or sessionStorage)
let memoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  memoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return memoryAccessToken;
}

/**
 * Unwraps the standalone MongoDB backend envelope `{ success, message, data, pagination }`
 * while staying 100% compatible with flat JSON payloads.
 */
export function unwrapApiPayload<T>(payload: any): T {
  if (
    payload &&
    typeof payload === 'object' &&
    typeof payload.success === 'boolean' &&
    'data' in payload &&
    payload.data !== undefined
  ) {
    return payload.data as T;
  }
  return payload as T;
}

async function tryRefreshSession(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'VantageCRM',
        },
      });
      if (!res.ok) {
        memoryAccessToken = null;
        return null;
      }
      const raw = await res.json();
      const data = unwrapApiPayload<{ accessToken?: string }>(raw);
      memoryAccessToken = data?.accessToken || null;
      return memoryAccessToken;
    } catch {
      memoryAccessToken = null;
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'VantageCRM');

  if (memoryAccessToken) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/login')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      return apiFetch<T>(path, options, false);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const errBody = await res.json().catch(() => null);
      if (errBody?.error) message = errBody.error;
      else if (errBody?.message) message = errBody.message;
    }
    throw new Error(message);
  }

  if (contentType.includes('application/json')) {
    const raw = await res.json();
    return unwrapApiPayload<T>(raw);
  }
  return (await res.text()) as unknown as T;
}

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const headers = new Headers({ 'X-Requested-With': 'VantageCRM' });
  if (memoryAccessToken) {
    headers.set('Authorization', `Bearer ${memoryAccessToken}`);
  }
  const res = await fetch(`${API_BASE}${path}`, {
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Unable to export CSV.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
