import {
  type AuthenticatedUser,
  type LiveJoinInfo,
  type LiveSessionDto,
  type LiveSharedFile,
  Permission,
} from '@gep/types';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type Request } from 'express';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { RequirePermissions } from '@/common/decorators/roles.decorator';

import { GuestPermissionDto, ScheduleLiveSessionDto } from './dto/live.dto';

/** Shape of the in-memory multipart file provided by Multer. */
interface MulterFile {
  originalname: string;
  buffer: Buffer;
  mimetype: string;
  size: number;
}
import { toLiveSessionDto } from './live-session.mapper';
import { LiveSessionService } from './live-session.service';

@ApiTags('live')
@ApiBearerAuth('access-token')
@Controller('live')
export class LiveSessionController {
  constructor(private readonly live: LiveSessionService) {}

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('courses/:courseId/sessions')
  @ApiOperation({ summary: 'Schedule a live session (host)' })
  async schedule(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() host: AuthenticatedUser,
    @Body() dto: ScheduleLiveSessionDto,
  ): Promise<LiveSessionDto> {
    return toLiveSessionDto(await this.live.schedule(courseId, host, dto));
  }

  @Get('courses/:courseId/sessions')
  @ApiOperation({ summary: 'List sessions for a course (host/enrolled)' })
  async list(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() viewer: AuthenticatedUser,
  ): Promise<LiveSessionDto[]> {
    const sessions = await this.live.listForCourse(courseId, viewer);
    return sessions.map(toLiveSessionDto);
  }

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('sessions/:id/start')
  @ApiOperation({ summary: 'Start a scheduled session (host)' })
  async start(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<LiveSessionDto> {
    return toLiveSessionDto(await this.live.start(id, actor));
  }

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('sessions/:id/end')
  @ApiOperation({ summary: 'End a live session (host)' })
  async end(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<LiveSessionDto> {
    return toLiveSessionDto(await this.live.end(id, actor));
  }

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('sessions/:id/cancel')
  @ApiOperation({ summary: 'Cancel a session (host)' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<LiveSessionDto> {
    return toLiveSessionDto(await this.live.cancel(id, actor));
  }

  @Post('sessions/:id/join')
  @ApiOperation({ summary: 'Get a LiveKit join token (entitled participants)' })
  async join(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('displayName') displayName?: string,
  ): Promise<LiveJoinInfo> {
    const name = displayName?.slice(0, 80) ?? user.email;
    const { session, token, url, isHost } = await this.live.join(id, user, name);
    return {
      session: toLiveSessionDto(session),
      token,
      url,
      role: isHost ? 'host' : 'participant',
    };
  }

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('sessions/:id/files')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  @ApiOperation({ summary: 'Upload & share a file in the session (host)' })
  async uploadFile(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file: MulterFile | undefined,
    @Req() req: Request,
  ): Promise<LiveSharedFile> {
    if (!file) throw new BadRequestException('file is required');
    const baseUrl = `${req.protocol}://${req.get('host') ?? ''}`;
    return this.live.saveSessionFile(id, actor, file, baseUrl);
  }

  @RequirePermissions(Permission.LIVE_SESSION_HOST)
  @Post('sessions/:id/participants/:identity/permissions')
  @ApiOperation({ summary: 'Promote/demote a participant to guest publisher (host)' })
  async setGuestPermission(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('identity') identity: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: GuestPermissionDto,
  ): Promise<{ identity: string; canPublish: boolean }> {
    await this.live.setGuestPublish(id, actor, identity, dto.canPublish);
    return { identity, canPublish: dto.canPublish };
  }
}
