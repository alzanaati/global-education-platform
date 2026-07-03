import { Module } from '@nestjs/common';

import { CatalogModule } from '@/modules/catalog/catalog.module';

import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

/** Read-only reporting over the operational database. */
@Module({
  imports: [CatalogModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
