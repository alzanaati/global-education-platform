/**
 * Browser-exposed runtime configuration. Only NEXT_PUBLIC_* vars are available
 * client-side. Centralized here so components never read process.env directly.
 */
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export const env = {
  apiUrl,
  /** API base without the version segment — used for version-neutral routes (health, meta). */
  apiOrigin: apiUrl.replace(/\/v\d+\/?$/, ''),
  wsUrl: process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4000',
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? 'Global Education Platform',
} as const;
