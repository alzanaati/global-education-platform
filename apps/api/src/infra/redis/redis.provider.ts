import { Logger, type Provider } from '@nestjs/common';
import { Redis, type RedisOptions } from 'ioredis';

import { AppConfigService } from '@/config/app-config.service';

import { REDIS_CLIENT } from './redis.constants';

/**
 * Factory that constructs the shared ioredis client. Uses a lazy, resilient
 * connection strategy suitable for containerized deployments where Redis may
 * start slightly after the API.
 */
export const redisProvider: Provider = {
  provide: REDIS_CLIENT,
  inject: [AppConfigService],
  useFactory: (config: AppConfigService): Redis => {
    const logger = new Logger('RedisClient');
    const { host, port, password, url, tls } = config.redis;

    const options: RedisOptions = {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
      retryStrategy: (times) => Math.min(times * 200, 5_000),
      ...(tls ? { tls: {} } : {}),
    };

    // `config.redis.password` is already normalized to `undefined` when empty.
    const client = url ? new Redis(url, options) : new Redis({ host, port, password, ...options });

    client.on('connect', () => logger.log(`Redis connecting to ${host}:${port}`));
    client.on('ready', () => logger.log('Redis ready'));
    client.on('error', (err) => logger.error(`Redis error: ${err.message}`));
    client.on('close', () => logger.warn('Redis connection closed'));

    return client;
  },
};
