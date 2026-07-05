'use client';

import { useState } from 'react';

import { cn } from '@/lib/utils';

import { ChatPanel } from './chat/chat-panel';
import { FilesPanel } from './files/files-panel';
import { ParticipantsPanel } from './participants/participants-panel';

type Tab = 'chat' | 'files' | 'people';

const TABS: { id: Tab; label: string }[] = [
  { id: 'chat', label: 'الدردشة' },
  { id: 'files', label: 'الملفات' },
  { id: 'people', label: 'الحضور' },
];

export function SidePanel({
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
  const [tab, setTab] = useState<Tab>('chat');

  return (
    <aside className="border-border bg-card flex w-80 shrink-0 flex-col border-s">
      <div className="border-border flex border-b">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex-1 py-2 text-sm transition-colors',
              tab === t.id
                ? 'border-primary text-foreground border-b-2 font-medium'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'chat' && <ChatPanel sessionId={sessionId} token={token} />}
        {tab === 'files' && <FilesPanel sessionId={sessionId} token={token} isHost={isHost} />}
        {tab === 'people' && (
          <ParticipantsPanel
            sessionId={sessionId}
            token={token}
            isHost={isHost}
            hostIdentity={hostIdentity}
          />
        )}
      </div>
    </aside>
  );
}
