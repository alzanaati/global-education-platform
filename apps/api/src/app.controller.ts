import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '@/common/decorators/public.decorator';

/** Root informational endpoint. Confirms the service identity and version. */
@ApiTags('meta')
@Controller({ version: VERSION_NEUTRAL })
export class AppController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Service metadata' })
  info(): { name: string; version: string; status: 'ok' } {
    return {
      name: 'Global Education Platform API',
      version: process.env.npm_package_version ?? '0.1.0',
      status: 'ok',
    };
  }
}
