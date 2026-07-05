'use client';

import type { LiveChatMessage } from '@gep/types';
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { createLiveSocket } from '@/lib/socket';

/**
 * Connects to the `/live` Socket.IO namespace, joins the session room, and
 * streams chat messages. `send` publishes a message to everyone in the room.
 */
export function useLiveChat(sessionId: string, token: string | null) {
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!token || !sessionId) return;
    const socket = createLiveSocket(token);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('session:join', { sessionId });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('chat:message', (message: LiveChatMessage) =>
      setMessages((prev) => [...prev, message]),
    );

    return () => {
      socket.emit('session:leave', { sessionId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [sessionId, token]);

  const send = (body: string) => {
    const text = body.trim();
    if (text) socketRef.current?.emit('chat:message', { sessionId, body: text });
  };

  return { messages, send, connected };
}
