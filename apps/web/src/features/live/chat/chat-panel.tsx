'use client';

import { Send } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

import { useLiveChat } from './use-live-chat';

export function ChatPanel({ sessionId, token }: { sessionId: string; token: string | null }) {
  const { messages, send, connected } = useLiveChat(sessionId, token);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const submit = () => {
    if (!text.trim()) return;
    send(text);
    setText('');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-muted-foreground pt-6 text-center text-sm">
            {connected ? 'لا توجد رسائل بعد.' : 'جارٍ الاتصال بالدردشة…'}
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className="text-sm">
            <span className="text-primary font-medium">{m.displayName}</span>
            <p className="text-foreground/90 whitespace-pre-wrap break-words">{m.body}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <div className="border-border flex gap-2 border-t p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="اكتب رسالة…"
          maxLength={2000}
          className="border-input bg-background focus-visible:ring-ring flex-1 rounded-md border px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2"
        />
        <Button size="icon" onClick={submit} disabled={!connected} aria-label="إرسال">
          <Send />
        </Button>
      </div>
    </div>
  );
}
