import { Module } from '@nestjs/common';

import { CatalogModule } from '@/modules/catalog/catalog.module';
import { EnrollmentModule } from '@/modules/enrollment/enrollment.module';

import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { StorageService } from './storage.service';

/**
 * Media module: presigned upload/playback for lesson content, with entitlement
 * checks that tie into course ownership and enrollment.
 */
@Module({
  imports: [CatalogModule, EnrollmentModule],
  controllers: [MediaController],
  providers: [StorageService, MediaService],
  exports: [StorageService],
})
export class MediaModule {}
