import type { ApiError, ApiResponse } from '@gep/types';

import { env } from './env';

/** Thrown for any non-2xx API response; carries the structured error envelope. */
export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, string[]>,
    public readonly traceId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Bearer token for authenticated requests (wired into auth store in Phase 2). */
  token?: string;
}

/**
 * Typed fetch wrapper that speaks the platform's {@link ApiResponse} envelope
 * and unwraps `data`. Throws {@link ApiClientError} on failure so callers (and
 * TanStack Query) get consistent error handling.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, token, headers, ...rest } = options;
  const url = path.startsWith('http') ? path : `${env.apiUrl}${path}`;

  const response = await fetch(url, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = (isJson ? await response.json().catch(() => null) : null) as
    ApiResponse<T> | ApiError | null;

  if (!response.ok || (payload && payload.success === false)) {
    const err = (payload as ApiError | null)?.error;
    throw new ApiClientError(
      response.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? response.statusText,
      err?.details,
      err?.traceId,
    );
  }

  // Guard against a 2xx response that isn't the expected JSON envelope, so a
  // null/non-JSON body can never throw while unwrapping `.data`.
  return (payload as ApiResponse<T> | null)?.data as T;
}
