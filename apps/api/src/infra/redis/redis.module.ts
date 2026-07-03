import { Global, Module } from '@nestjs/common';

import { REDIS_CLIENT } from './redis.constants';
import { redisProvider } from './redis.provider';
import { RedisService } from './redis.service';

/**
 * Global Redis module exposing both the raw client (via {@link REDIS_CLIENT})
 * and the {@link RedisService} convenience wrapper.
 */
@Global()
@Module({
  providers: [redisProvider, RedisService],
  exports: [REDIS_CLIENT, RedisService],
})
export class RedisModule {}
