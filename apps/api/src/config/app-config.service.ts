import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { type AppConfig, type ConfigTree } from './configuration';

/**
 * Thin, fully-typed wrapper over Nest's ConfigService so feature code never
 * reaches into raw env keys. Inject this instead of ConfigService.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService<ConfigTree, true>) {}

  get all(): AppConfig {
    return this.config.get('app', { infer: true });
  }

  get http(): AppConfig['http'] {
    return this.all.http;
  }

  get database(): AppConfig['database'] {
    return this.all.database;
  }

  get redis(): AppConfig['redis'] {
    return this.all.redis;
  }

  get auth(): AppConfig['auth'] {
    return this.all.auth;
  }

  get throttle(): AppConfig['throttle'] {
    return this.all.throttle;
  }

  get storage(): AppConfig['storage'] {
    return this.all.storage;
  }

  get livekit(): AppConfig['livekit'] {
    return this.all.livekit;
  }

  get mail(): AppConfig['mail'] {
    return this.all.mail;
  }

  get observability(): AppConfig['observability'] {
    return this.all.observability;
  }

  get isProduction(): boolean {
    return this.all.isProduction;
  }

  get isDevelopment(): boolean {
    return this.all.isDevelopment;
  }
}
