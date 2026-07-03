import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';

import { AppConfigService } from '@/config/app-config.service';

/**
 * Mints LiveKit access tokens (signed JWTs) for joining rooms. Signing is a
 * local operation, so tokens can be issued without contacting the LiveKit
 * server; the client uses the token to connect to the SFU at `serverUrl`.
 */
@Injectable()
export class LiveKitService {
  private readonly logger = new Logger(LiveKitService.name);
  private readonly apiKey?: string;
  private readonly apiSecret?: string;
  readonly serverUrl?: string;

  constructor(config: AppConfigService) {
    this.apiKey = config.livekit.apiKey;
    this.apiSecret = config.livekit.apiSecret;
    this.serverUrl = config.livekit.url;
    if (!this.isConfigured) {
      this.logger.warn('LiveKit is not configured; live sessions cannot be joined');
    }
  }

  get isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiSecret && this.serverUrl);
  }

  /**
   * Create a participant join token for a room. Hosts may publish media and
   * moderate (room admin); participants may subscribe and send data (chat).
   */
  async createJoinToken(params: {
    roomName: string;
    identity: string;
    name: string;
    isHost: boolean;
  }): Promise<string> {
    if (!this.apiKey || !this.apiSecret) {
      throw new ServiceUnavailableException('LiveKit is not configured');
    }

    const token = new AccessToken(this.apiKey, this.apiSecret, {
      identity: params.identity,
      name: params.name,
      ttl: '2h',
    });
    token.addGrant({
      room: params.roomName,
      roomJoin: true,
      canPublish: params.isHost,
      canSubscribe: true,
      canPublishData: true,
      roomAdmin: params.isHost,
    });

    return token.toJwt();
  }
}
