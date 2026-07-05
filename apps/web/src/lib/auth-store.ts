'use client';

/**
 * Minimal browser-side access-token store backing the live classroom until the
 * full auth store lands. The login page writes the token here; `useAccessToken`
 * subscribes to changes. We re-dispatch a `storage` event on write so the
 * current tab (not just other tabs) reacts immediately.
 */
export const ACCESS_TOKEN_KEY = 'gep.accessToken';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  window.dispatchEvent(new StorageEvent('storage', { key: ACCESS_TOKEN_KEY, newValue: token }));
}

export function clearStoredToken(): void {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.dispatchEvent(new StorageEvent('storage', { key: ACCESS_TOKEN_KEY, newValue: null }));
}
