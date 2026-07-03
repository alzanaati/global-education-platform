import {
  type AuthenticatedUser,
  type CourseAnalytics,
  type InstructorAnalytics,
  Permission,
  type PlatformAnalytics,
} from '@gep/types';
import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';

import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth('access-token')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @RequirePermissions(Permission.PLATFORM_ADMIN)
  @Get('platform')
  @ApiOperation({ summary: 'Platform-wide analytics (admin)' })
  platform(): Promise<PlatformAnalytics> {
    return this.analytics.platform();
  }

  @RequirePermissions(Permission.COURSE_READ)
  @Get('instructor')
  @ApiOperation({ summary: 'Analytics for my authored courses' })
  instructor(@CurrentUser('id') instructorId: string): Promise<InstructorAnalytics> {
    return this.analytics.instructor(instructorId);
  }

  @RequirePermissions(Permission.COURSE_READ)
  @Get('courses/:id')
  @ApiOperation({ summary: 'Analytics for a course I own (or admin)' })
  course(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<CourseAnalytics> {
    return this.analytics.course(id, actor);
  }
}
