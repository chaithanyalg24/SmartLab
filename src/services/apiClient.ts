const SESSION_TOKEN_STORAGE_KEY = 'smartlab_session_token';

export function getSessionToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setSessionToken(token: string | null | undefined): void {
  try {
    if (token) {
      sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function clearSessionToken(): void {
  setSessionToken(null);
}

export async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T; error?: string }> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'SmartLab-Client');
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Authorization')) {
    const token = getSessionToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const method = (options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' || method === 'HEAD' ? 3 : 1;
  let res: Response | null = null;
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });
      break;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }
  }

  if (!res) {
    return {
      ok: false,
      status: 0,
      data: {} as T,
      error:
        lastError instanceof Error && lastError.message && lastError.message !== 'Failed to fetch'
          ? lastError.message
          : 'Unable to reach the SmartLab server. Please try again in a moment.',
    };
  }

  let parsed: any = {};
  try {
    parsed = await res.json();
  } catch {
    parsed = {};
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      data: parsed as T,
      error: parsed?.error || parsed?.message || `Request failed with HTTP ${res.status}`,
    };
  }

  return {
    ok: true,
    status: res.status,
    data: parsed as T,
  };
}
