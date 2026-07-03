import { NotificationType } from '@gep/types';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

import { AppEvent, type EnrollmentCreatedEvent } from '@/common/events/app-events';

import { NotificationService } from './notification.service';

/** Turns domain events into in-app notifications, decoupled from producers. */
@Injectable()
export class NotificationListener {
  constructor(private readonly notifications: NotificationService) {}

  @OnEvent(AppEvent.EnrollmentCreated)
  async onEnrollmentCreated(event: EnrollmentCreatedEvent): Promise<void> {
    await this.notifications.notify(event.userId, {
      type: NotificationType.ENROLLMENT_CONFIRMED,
      title: 'You are enrolled',
      body: `You now have access to "${event.courseTitle}".`,
      data: { courseId: event.courseId },
    });
  }
}
