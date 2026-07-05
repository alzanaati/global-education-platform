'use client';

import { useSyncExternalStore } from 'react';

import { ACCESS_TOKEN_KEY, getStoredToken } from '@/lib/auth-store';

function subscribe(onChange: () => void): () => void {
  const handler = (e: StorageEvent) => {
    if (e.key === null || e.key === ACCESS_TOKEN_KEY) onChange();
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

/** Reactive access token from local storage (null during SSR / when signed out). */
export function useAccessToken(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => getStoredToken(),
    () => null,
  );
}
