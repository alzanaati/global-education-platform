'use client';

import '@livekit/components-styles';

import { LiveKitRoom, RoomAudioRenderer } from '@livekit/components-react';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode } from 'react';

import { ControlBar } from './control-bar';
import { useAccessToken } from './hooks/use-access-token';
import { useLiveJoin } from './hooks/use-live-join';
import { SidePanel } from './side-panel';
import { Stage } from './stage';

/**
 * Top-level live classroom: fetches a LiveKit token from the backend, connects
 * to the SFU, and composes the stage, controls, and side panel (chat / files /
 * participants) inside a single `LiveKitRoom` context.
 */
export function LiveClassRoom({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const token = useAccessToken();
  const { data, isLoading, isError, error } = useLiveJoin(sessionId, token);

  if (!token) {
    return (
      <Centered>
        <p>
          يجب{' '}
          <Link
            className="text-primary underline"
            href={`/login?next=${encodeURIComponent(`/live?s=${sessionId}`)}`}
          >
            تسجيل الدخول
          </Link>{' '}
          للانضمام إلى الفصل.
        </p>
      </Centered>
    );
  }
  if (isLoading) {
    return (
      <Centered>
        <Loader2 className="size-6 animate-spin" />
        <span>جارٍ الاتصال بالفصل…</span>
      </Centered>
    );
  }
  if (isError || !data) {
    return (
      <Centered>
        <p className="text-destructive">
          تعذّر الانضمام: {(error as Error)?.message ?? 'خطأ غير معروف'}
        </p>
      </Centered>
    );
  }

  const isHost = data.role === 'host';
  const hostIdentity = data.session.host.id;

  return (
    <LiveKitRoom
      serverUrl={data.url}
      token={data.token}
      connect
      // The host publishes on entry; learners join muted until promoted.
      audio={isHost}
      video={isHost}
      onDisconnected={() => router.push('/')}
      data-lk-theme="default"
      className="bg-background text-foreground flex h-screen w-full flex-col overflow-hidden"
    >
      <div className="flex min-h-0 flex-1" dir="rtl">
        <SidePanel
          sessionId={sessionId}
          token={token}
          isHost={isHost}
          hostIdentity={hostIdentity}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Stage hostIdentity={hostIdentity} title={data.session.title} />
          <ControlBar isHost={isHost} />
        </div>
      </div>
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div
      className="bg-background text-muted-foreground flex h-screen flex-col items-center justify-center gap-3"
      dir="rtl"
    >
      {children}
    </div>
  );
}
