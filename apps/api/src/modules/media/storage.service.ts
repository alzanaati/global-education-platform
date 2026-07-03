import { randomUUID } from 'node:crypto';

import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

import { AppConfigService } from '@/config/app-config.service';

const UPLOAD_TTL = 900; // 15 min
const DOWNLOAD_TTL = 3600; // 1 hour

/**
 * S3-compatible object storage. Presigning is a local signing operation (no
 * round-trip to the store), so upload/playback URLs can be issued cheaply and
 * work against MinIO in dev or any S3 provider in production.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicBaseUrl?: string;

  constructor(private readonly config: AppConfigService) {
    const s3 = this.config.storage;
    this.bucket = s3.bucket;
    this.publicBaseUrl = s3.publicUrl;

    if (s3.accessKey && s3.secretKey) {
      this.client = new S3Client({
        region: s3.region,
        ...(s3.endpoint ? { endpoint: s3.endpoint } : {}),
        forcePathStyle: s3.forcePathStyle,
        credentials: { accessKeyId: s3.accessKey, secretAccessKey: s3.secretKey },
      });
    } else {
      this.client = null;
      this.logger.warn('Object storage is not configured; media endpoints will be unavailable');
    }
  }

  get isConfigured(): boolean {
    return this.client !== null;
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

  /** Presigned PUT URL for a direct browser upload. */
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

  /** Presigned GET URL for time-limited playback/download. */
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
