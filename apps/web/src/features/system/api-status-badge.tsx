'use client';

import { CheckCircle2, Loader2, XCircle } from 'lucide-react';

import { cn } from '@/lib/utils';

import { useApiHealth } from './use-api-health';

/** Live badge reflecting API reachability, driven by TanStack Query polling. */
export function ApiStatusBadge() {
  const { data, isLoading, isError } = useApiHealth();

  const state = isLoading ? 'loading' : isError ? 'down' : 'up';
  const config = {
    loading: { icon: Loader2, label: 'Checking API…', cls: 'text-muted-foreground', spin: true },
    up: { icon: CheckCircle2, label: 'API online', cls: 'text-emerald-500', spin: false },
    down: { icon: XCircle, label: 'API unreachable', cls: 'text-destructive', spin: false },
  }[state];

  const Icon = config.icon;

  return (
    <span
      className={cn(
        'border-border bg-card inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium',
        config.cls,
      )}
      role="status"
    >
      <Icon className={cn('size-3.5', config.spin && 'animate-spin')} />
      {config.label}
      {state === 'up' && data ? (
        <span className="text-muted-foreground">· up {Math.floor(data.uptime)}s</span>
      ) : null}
    </span>
  );
}
