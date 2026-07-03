import { type NotificationType } from '@gep/types';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { type Notification, type Prisma } from '@prisma/client';
import { type Queue } from 'bullmq';

import { type PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { PrismaService } from '@/infra/prisma/prisma.service';
import { QUEUE, type NotificationJobData } from '@/infra/queue/queue.constants';

export interface NotifyInput {
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(QUEUE.NOTIFICATIONS) private readonly queue: Queue<NotificationJobData>,
  ) {}

  /** Create a single in-app notification synchronously. */
  notify(userId: string, input: NotifyInput): Promise<Notification> {
    return this.prisma.notification.create({
      data: {
        userId,
        type: input.type,
        title: input.title,
        body: input.body,
        ...(input.data !== undefined ? { data: input.data } : {}),
      },
    });
  }

  /** Fan out a notification to many users via the background worker. */
  async broadcast(userIds: string[], input: NotifyInput): Promise<void> {
    if (userIds.length === 0) return;
    await this.queue.add('bulk', {
      userIds,
      type: input.type,
      title: input.title,
      body: input.body,
      ...(input.data !== undefined ? { data: input.data as Record<string, unknown> } : {}),
    });
  }

  /** Bulk persist — invoked by the notifications processor. */
  async createMany(job: NotificationJobData): Promise<number> {
    const result = await this.prisma.notification.createMany({
      data: job.userIds.map((userId) => ({
        userId,
        type: job.type as NotificationType,
        title: job.title,
        body: job.body,
        ...(job.data ? { data: job.data as Prisma.InputJsonValue } : {}),
      })),
    });
    return result.count;
  }

  async listMine(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<{ items: Notification[]; total: number }> {
    const where: Prisma.NotificationWhereInput = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { items, total };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  async markRead(userId: string, id: string): Promise<Notification> {
    const notification = await this.prisma.notification.findFirst({ where: { id, userId } });
    if (!notification) throw new NotFoundException('Notification not found');
    return this.prisma.notification.update({
      where: { id },
      data: { readAt: notification.readAt ?? new Date() },
    });
  }

  async markAllRead(userId: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return result.count;
  }
}
