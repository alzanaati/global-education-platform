import { type AppConfigService } from '@/config/app-config.service';

import { LiveKitService } from './livekit.service';

function makeConfig(livekit: Partial<AppConfigService['livekit']> = {}): AppConfigService {
  return {
    livekit: {
      url: 'ws://localhost:7880',
      apiKey: 'devkey',
      apiSecret: 'devsecret-at-least-32-chars-long-000',
      ...livekit,
    },
  } as AppConfigService;
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const [, payload] = jwt.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
}

describe('LiveKitService', () => {
  it('reports configured when key/secret/url are present', () => {
    expect(new LiveKitService(makeConfig()).isConfigured).toBe(true);
  });

  it('reports unconfigured when the secret is missing', () => {
    expect(new LiveKitService(makeConfig({ apiSecret: undefined })).isConfigured).toBe(false);
  });

  it('mints a host token with publish + admin grants', async () => {
    const service = new LiveKitService(makeConfig());
    const jwt = await service.createJoinToken({
      roomName: 'course-abc',
      identity: 'user-1',
      name: 'Ada',
      isHost: true,
    });
    const payload = decodeJwtPayload(jwt);
    expect(payload.sub).toBe('user-1');
    const grant = payload.video as { room: string; canPublish?: boolean; roomAdmin?: boolean };
    expect(grant.room).toBe('course-abc');
    expect(grant.canPublish).toBe(true);
    expect(grant.roomAdmin).toBe(true);
  });

  it('mints a participant token without publish rights', async () => {
    const service = new LiveKitService(makeConfig());
    const jwt = await service.createJoinToken({
      roomName: 'course-abc',
      identity: 'user-2',
      name: 'Grace',
      isHost: false,
    });
    const grant = decodeJwtPayload(jwt).video as { canPublish?: boolean; canSubscribe?: boolean };
    // LiveKit omits false grant flags, so canPublish is absent/false.
    expect(grant.canPublish ?? false).toBe(false);
    expect(grant.canSubscribe).toBe(true);
  });

  it('throws when unconfigured', async () => {
    const service = new LiveKitService(makeConfig({ apiKey: undefined }));
    await expect(
      service.createJoinToken({ roomName: 'r', identity: 'i', name: 'n', isHost: false }),
    ).rejects.toThrow();
  });
});
