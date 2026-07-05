'use client';

import { useParticipants } from '@livekit/components-react';
import { Mic, MicOff } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useGuestControls } from './use-guest-controls';

export function ParticipantsPanel({
  sessionId,
  token,
  isHost,
  hostIdentity,
}: {
  sessionId: string;
  token: string | null;
  isHost: boolean;
  hostIdentity: string;
}) {
  const participants = useParticipants();
  const { setCanPublish, pending } = useGuestControls(sessionId, token);

  return (
    <div className="flex h-full flex-col p-3">
      <p className="text-muted-foreground mb-2 text-xs">{participants.length} مشارك</p>
      <ul className="space-y-2 overflow-y-auto">
        {participants.map((p) => {
          const isTheHost = p.identity === hostIdentity;
          const canPublish = p.permissions?.canPublish ?? false;
          return (
            <li
              key={p.sid}
              className="border-border flex items-center gap-2 rounded-md border p-2 text-sm"
            >
              <span className="min-w-0 flex-1 truncate">
                {p.name || p.identity}
                {isTheHost && <span className="text-primary text-xs"> · المعلم</span>}
              </span>
              {canPublish ? (
                <Mic className="text-primary size-4 shrink-0" />
              ) : (
                <MicOff className="text-muted-foreground size-4 shrink-0" />
              )}
              {isHost && !isTheHost && (
                <Button
                  size="sm"
                  variant={canPublish ? 'outline' : 'secondary'}
                  disabled={pending === p.identity}
                  onClick={() => void setCanPublish(p.identity, !canPublish)}
                >
                  {canPublish ? 'إلغاء البثّ' : 'سماح بالبثّ'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
