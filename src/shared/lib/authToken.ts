const ACCESS_TOKEN_KEY = 'claim_access_token';

// Access token persists across reloads in localStorage; same-origin scripts can read it.
// The backend sets an HttpOnly refresh cookie at login and clears it at logout.
// Refresh currently has no server-side rotation/reuse detection or token revocation.
// Moving access tokens to memory needs a separate bootstrap/session design.

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
    window.dispatchEvent(new StorageEvent('storage', { key: ACCESS_TOKEN_KEY }));
  } catch {
    // Ignore storage quota or security errors
  }
}

export function clearAccessToken(): void {
  setAccessToken(null);
}
