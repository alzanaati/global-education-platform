import {
  type AuthenticatedUser,
  Permission,
  type PlaybackUrl,
  type PresignedUpload,
} from '@gep/types';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';

import { LessonUploadUrlDto } from './dto/media.dto';
import { MediaService } from './media.service';

@ApiTags('media')
@ApiBearerAuth('access-token')
@Controller()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @RequirePermissions(Permission.COURSE_WRITE)
  @Post('courses/:courseId/modules/:moduleId/lessons/:lessonId/upload-url')
  @ApiOperation({ summary: 'Get a presigned upload URL for a lesson (owner/admin)' })
  async lessonUploadUrl(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: LessonUploadUrlDto,
  ): Promise<PresignedUpload> {
    return this.media.createLessonUploadUrl(
      courseId,
      moduleId,
      lessonId,
      actor,
      dto.filename,
      dto.contentType,
    );
  }

  @Get('lessons/:lessonId/playback-url')
  @ApiOperation({ summary: 'Get a time-limited playback URL (entitled viewers)' })
  async playbackUrl(
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @CurrentUser() viewer: AuthenticatedUser,
  ): Promise<PlaybackUrl> {
    return this.media.getLessonPlaybackUrl(lessonId, viewer);
  }
}
