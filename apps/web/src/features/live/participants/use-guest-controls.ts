'use client';

import { useCallback, useState } from 'react';

import { apiFetch } from '@/lib/api-client';

/**
 * Host-only control to grant/revoke a participant's publish permission
 * (guest hosting). Applied server-side via LiveKit and reflected live.
 */
export function useGuestControls(sessionId: string, token: string | null) {
  const [pending, setPending] = useState<string | null>(null);

  const setCanPublish = useCallback(
    async (identity: string, canPublish: boolean) => {
      if (!token) return;
      setPending(identity);
      try {
        await apiFetch(`/live/sessions/${sessionId}/participants/${identity}/permissions`, {
          method: 'POST',
          token,
          body: { canPublish },
        });
      } finally {
        setPending(null);
      }
    },
    [sessionId, token],
  );

  return { setCanPublish, pending };
}
