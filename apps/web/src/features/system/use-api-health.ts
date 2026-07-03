'use client';

import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '@/lib/api-client';
import { env } from '@/lib/env';

interface LivenessResult {
  status: string;
  uptime: number;
}

/**
 * Polls the API liveness probe. Demonstrates the end-to-end wiring between the
 * web client, the typed API client, and the NestJS service.
 */
export function useApiHealth() {
  return useQuery({
    queryKey: ['api-health'],
    queryFn: () => apiFetch<LivenessResult>(`${env.apiOrigin}/health/live`),
    refetchInterval: 15_000,
    retry: false,
  });
}
