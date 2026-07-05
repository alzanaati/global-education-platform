'use client';

import type { LiveJoinInfo } from '@gep/types';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api-client';

/**
 * Exchanges the user's session for a LiveKit join token via the backend. The
 * response also carries the SFU URL and the caller's role (host/participant).
 */
export function useLiveJoin(sessionId: string, token: string | null, displayName?: string) {
  return useQuery({
    queryKey: ['live-join', sessionId],
    enabled: Boolean(sessionId && token),
    retry: false,
    staleTime: 60_000,
    queryFn: () => {
      const qs = displayName ? `?displayName=${encodeURIComponent(displayName)}` : '';
      return apiFetch<LiveJoinInfo>(`/live/sessions/${sessionId}/join${qs}`, {
        method: 'POST',
        token: token ?? undefined,
      });
    },
  });
}
