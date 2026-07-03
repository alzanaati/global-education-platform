import { randomUUID } from 'node:crypto';

import {
  type AuthenticatedUser,
  type LiveChatMessage,
  type LivePresenceEvent,
  resolvePermissions,
} from '@gep/types';
import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { type DefaultEventsMap, type Server, type Socket } from 'socket.io';

import { TokenService } from '@/modules/auth/services/token.service';

import { LiveSessionService } from './live-session.service';

interface SocketState {
  user: AuthenticatedUser;
  displayName: string;
  sessions: Set<string>;
}

/** Socket with our typed `data` payload (socket.io's 4th generic). */
type LiveSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketState>;

/**
 * Realtime chat & presence for live sessions. Clients connect to the `/live`
 * namespace with a JWT access token in the handshake auth; each session maps
 * to a socket.io room. Entitlement is enforced on join via
 * {@link LiveSessionService}.
 */
@WebSocketGateway({
  namespace: 'live',
  cors: { origin: true, credentials: true },
})
export class LiveChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(LiveChatGateway.name);

  @WebSocketServer() server!: Server;

  constructor(
    private readonly tokens: TokenService,
    private readonly live: LiveSessionService,
  ) {}

  async handleConnection(client: LiveSocket): Promise<void> {
    try {
      const token = this.extractToken(client);
      const claims = await this.tokens.verifyAccess(token);
      const roles = claims.roles;
      client.data = {
        user: {
          id: claims.sub,
          email: claims.email,
          roles,
          permissions: [...resolvePermissions(roles)],
          status: 'ACTIVE',
        },
        displayName: claims.email,
        sessions: new Set<string>(),
      };
      this.logger.debug(`Live socket connected: ${claims.sub}`);
    } catch {
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: LiveSocket): void {
    const state = client.data;
    if (!state?.sessions) return;
    for (const sessionId of state.sessions) {
      this.server.to(sessionId).emit('presence', this.presence(sessionId, state, 'left'));
    }
  }

  @SubscribeMessage('session:join')
  async onJoin(
    @ConnectedSocket() client: LiveSocket,
    @MessageBody() body: { sessionId?: string },
  ): Promise<{ ok: true }> {
    const sessionId = this.requireSessionId(body);
    await this.live.assertCanParticipate(sessionId, client.data.user).catch(() => {
      throw new WsException('Not entitled to this session');
    });

    await client.join(sessionId);
    client.data.sessions.add(sessionId);
    this.server.to(sessionId).emit('presence', this.presence(sessionId, client.data, 'joined'));
    return { ok: true };
  }

  @SubscribeMessage('session:leave')
  async onLeave(
    @ConnectedSocket() client: LiveSocket,
    @MessageBody() body: { sessionId?: string },
  ): Promise<{ ok: true }> {
    const sessionId = this.requireSessionId(body);
    await client.leave(sessionId);
    client.data.sessions.delete(sessionId);
    this.server.to(sessionId).emit('presence', this.presence(sessionId, client.data, 'left'));
    return { ok: true };
  }

  @SubscribeMessage('chat:message')
  onMessage(
    @ConnectedSocket() client: LiveSocket,
    @MessageBody() body: { sessionId?: string; body?: string },
  ): { ok: true } {
    const sessionId = this.requireSessionId(body);
    if (!client.data.sessions.has(sessionId)) {
      throw new WsException('Join the session before sending messages');
    }
    const text = (body.body ?? '').trim();
    if (!text) throw new WsException('Message body is required');
    if (text.length > 2000) throw new WsException('Message too long');

    const message: LiveChatMessage = {
      id: randomUUID(),
      sessionId,
      userId: client.data.user.id,
      displayName: client.data.displayName,
      body: text,
      sentAt: new Date().toISOString(),
    };
    this.server.to(sessionId).emit('chat:message', message);
    return { ok: true };
  }

  private presence(
    sessionId: string,
    state: SocketState,
    event: 'joined' | 'left',
  ): LivePresenceEvent {
    return {
      sessionId,
      userId: state.user.id,
      displayName: state.displayName,
      event,
      at: new Date().toISOString(),
    };
  }

  private extractToken(client: Socket): string {
    const fromAuth = (client.handshake.auth as { token?: string } | undefined)?.token;
    const header = client.handshake.headers.authorization;
    const fromHeader = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    const token = fromAuth ?? fromHeader;
    if (!token) throw new WsException('Missing access token');
    return token;
  }

  private requireSessionId(body: { sessionId?: string }): string {
    if (!body?.sessionId) throw new WsException('sessionId is required');
    return body.sessionId;
  }
}
