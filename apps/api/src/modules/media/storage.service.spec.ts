import { type AppConfigService } from '@/config/app-config.service';

import { StorageService } from './storage.service';

function makeConfig(overrides: Partial<AppConfigService['storage']> = {}): AppConfigService {
  return {
    storage: {
      endpoint: 'http://localhost:9000',
      region: 'us-east-1',
      accessKey: 'test-access',
      secretKey: 'test-secret',
      bucket: 'gep-media',
      forcePathStyle: true,
      publicUrl: 'http://localhost:9000/gep-media',
      ...overrides,
    },
  } as AppConfigService;
}

describe('StorageService', () => {
  it('reports configured when credentials are present', () => {
    expect(new StorageService(makeConfig()).isConfigured).toBe(true);
  });

  it('reports unconfigured when credentials are missing', () => {
    const service = new StorageService(makeConfig({ accessKey: undefined, secretKey: undefined }));
    expect(service.isConfigured).toBe(false);
  });

  it('builds a sanitized, unique key under a prefix', () => {
    const service = new StorageService(makeConfig());
    const key = service.buildKey('courses/abc/lessons/def', 'My Lecture #1.MP4');
    expect(key).toMatch(/^courses\/abc\/lessons\/def\/[0-9a-f-]{36}-my-lecture-1.mp4$/);
  });

  it('signs a presigned upload URL for the bucket + key', async () => {
    const service = new StorageService(makeConfig());
    const { uploadUrl, key, expiresIn } = await service.createUploadUrl('a/b/c.mp4', 'video/mp4');
    expect(uploadUrl).toContain('gep-media');
    expect(uploadUrl).toContain('X-Amz-Signature');
    expect(key).toBe('a/b/c.mp4');
    expect(expiresIn).toBeGreaterThan(0);
  });

  it('signs a presigned download URL', async () => {
    const service = new StorageService(makeConfig());
    const { url } = await service.createDownloadUrl('a/b/c.mp4');
    expect(url).toContain('X-Amz-Signature');
  });

  it('builds a public URL when a public base is set', () => {
    const service = new StorageService(makeConfig());
    expect(service.publicUrl('a/b.png')).toBe('http://localhost:9000/gep-media/a/b.png');
  });

  it('returns null public URL when no public base is set', () => {
    const service = new StorageService(makeConfig({ publicUrl: undefined }));
    expect(service.publicUrl('a/b.png')).toBeNull();
  });
});
