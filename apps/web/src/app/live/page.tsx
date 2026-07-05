'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { LiveClassRoom } from '@/features/live/live-class-room';

function LiveRoom() {
  const params = useSearchParams();
  const sessionId = params.get('s') ?? '';
  return <LiveClassRoom sessionId={sessionId} />;
}

// Static route; the session id comes from the `?s=` query param (client-side)
// so the whole app can be statically exported.
export default function LivePage() {
  return (
    <Suspense>
      <LiveRoom />
    </Suspense>
  );
}
