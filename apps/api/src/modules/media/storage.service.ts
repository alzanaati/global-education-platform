import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

import { AppConfigService } from '@/config/app-config.service';

const UPLOAD_TTL = 900; // 15 min
const DOWNLOAD_TTL = 3600; // 1 hour

/**
 * Object storage with two drivers:
 *  - `s3`    — S3-compatible presigned upload/playback (production).
 *  - `local` — files written to a local directory and served statically under
 *              `/uploads` (temporary / no external provider required).
 *
 * Presigning is a local signing operation (no round-trip), so upload/playback
 * URLs are issued cheaply.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  readonly driver: 's3' | 'local';
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;
  private readonly localDir: string;

  constructor(private readonly config: AppConfigService) {
    const s3 = this.config.storage;
    this.driver = s3.driver;
    this.bucket = s3.bucket;
    this.publicBaseUrl = s3.publicUrl;
    this.localDir = resolve(s3.localDir ?? join(tmpdir(), 'gep-uploads'));

    if (this.driver === 's3' && s3.accessKey && s3.secretKey) {
      this.client = new S3Client({
        region: s3.region,
        ...(s3.endpoint ? { endpoint: s3.endpoint } : {}),
        forcePathStyle: s3.forcePathStyle,
        credentials: { accessKeyId: s3.accessKey, secretAccessKey: s3.secretKey },
      });
    } else {
      this.client = null;
      if (this.driver === 's3') {
        this.logger.warn('Object storage is not configured; media endpoints will be unavailable');
      } else {
        this.logger.log(`Using local file storage at ${this.localDir}`);
      }
    }
  }

  get isConfigured(): boolean {
    return this.driver === 'local' || this.client !== null;
  }

  /** Absolute directory that local files live in (served statically at /uploads). */
  get localRoot(): string {
    return this.localDir;
  }

  /** Build a collision-resistant, sanitized storage key under a prefix. */
  buildKey(prefix: string, filename: string): string {
    const safe = filename
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);
    return `${prefix.replace(/^\/+|\/+$/g, '')}/${randomUUID()}-${safe || 'file'}`;
  }

  /** Store bytes server-side under a key, using the active driver. */
  async saveObject(key: string, body: Buffer, contentType: string): Promise<void> {
    if (this.driver === 'local') {
      const filePath = join(this.localDir, key);
      await mkdir(dirname(filePath), { recursive: true });
      await writeFile(filePath, body);
      return;
    }
    const client = this.requireClient();
    await client.send(
      new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  /** A browser-usable URL to GET a stored object (`baseUrl` used for local). */
  async objectUrl(key: string, baseUrl: string): Promise<string> {
    if (this.driver === 'local') {
      return `${baseUrl.replace(/\/+$/, '')}/uploads/${key}`;
    }
    return (await this.createDownloadUrl(key)).url;
  }

  /** Presigned PUT URL for a direct browser upload (S3 only). */
  async createUploadUrl(
    key: string,
    contentType: string,
  ): Promise<{ key: string; uploadUrl: string; expiresIn: number }> {
    const client = this.requireClient();
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: UPLOAD_TTL });
    return { key, uploadUrl, expiresIn: UPLOAD_TTL };
  }

  /** Presigned GET URL for time-limited playback/download (S3 only). */
  async createDownloadUrl(key: string): Promise<{ url: string; expiresIn: number }> {
    const client = this.requireClient();
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    const url = await getSignedUrl(client, command, { expiresIn: DOWNLOAD_TTL });
    return { url, expiresIn: DOWNLOAD_TTL };
  }

  /** Stable public URL for assets served from a public bucket/CDN. */
  publicUrl(key: string): string | null {
    return this.publicBaseUrl ? `${this.publicBaseUrl.replace(/\/+$/, '')}/${key}` : null;
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new ServiceUnavailableException('Object storage is not configured');
    }
    return this.client;
  }
}
