import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';

import { AppConfigService } from './app-config.service';
import { buildConfig } from './configuration';
import { validateEnv } from './env.validation';

/**
 * Global configuration module. Validates the environment at bootstrap and
 * exposes the typed {@link AppConfigService} everywhere.
 */
@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      // `.env` is loaded by docker-compose / the shell in real deployments;
      // in local dev the root `.env` is read here as a convenience.
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
      load: [buildConfig],
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
