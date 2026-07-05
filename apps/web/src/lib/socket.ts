'use client';

import { io, type Socket } from 'socket.io-client';

import { env } from './env';

/**
 * Socket.IO client pointed at the API's `/live` namespace, authenticated with a
 * JWT access token in the handshake (matching the server gateway). Callers own
 * the lifecycle: create on mount, `disconnect()` on unmount.
 */
export function createLiveSocket(token: string): Socket {
  return io(`${env.wsUrl}/live`, {
    transports: ['websocket'],
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: 5,
  });
}
