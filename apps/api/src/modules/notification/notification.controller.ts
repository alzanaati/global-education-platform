import { type NotificationDto, type Paginated, type UnreadCount } from '@gep/types';
import { Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { buildPaginated } from '@/common/utils/pagination.util';

import { toNotificationDto } from './notification.mapper';
import { NotificationService } from './notification.service';

@ApiTags('notifications')
@ApiBearerAuth('access-token')
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notifications: NotificationService) {}

  @Get()
  @ApiOperation({ summary: 'List my notifications' })
  async list(
    @CurrentUser('id') userId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<Paginated<NotificationDto>> {
    const { items, total } = await this.notifications.listMine(userId, query);
    return buildPaginated(items.map(toNotificationDto), total, query.page, query.pageSize);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Count my unread notifications' })
  async unread(@CurrentUser('id') userId: string): Promise<UnreadCount> {
    return { unread: await this.notifications.unreadCount(userId) };
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark a notification read' })
  async markRead(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationDto> {
    return toNotificationDto(await this.notifications.markRead(userId, id));
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all my notifications read' })
  async markAll(@CurrentUser('id') userId: string): Promise<{ updated: number }> {
    return { updated: await this.notifications.markAllRead(userId) };
  }
}
