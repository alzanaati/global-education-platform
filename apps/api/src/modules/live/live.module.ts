import { Module } from '@nestjs/common';

import { AuthModule } from '@/modules/auth/auth.module';
import { CatalogModule } from '@/modules/catalog/catalog.module';
import { EnrollmentModule } from '@/modules/enrollment/enrollment.module';

import { LiveChatGateway } from './live-chat.gateway';
import { LiveSessionController } from './live-session.controller';
import { LiveSessionService } from './live-session.service';
import { LiveKitService } from './livekit.service';

/**
 * Live classrooms: scheduling & lifecycle of sessions, LiveKit join tokens,
 * and the realtime chat/presence WebSocket gateway.
 */
@Module({
  imports: [AuthModule, CatalogModule, EnrollmentModule],
  controllers: [LiveSessionController],
  providers: [LiveKitService, LiveSessionService, LiveChatGateway],
  exports: [LiveSessionService],
})
export class LiveModule {}
