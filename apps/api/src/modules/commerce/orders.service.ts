import { CourseStatus, NotificationType, OrderStatus } from '@gep/types';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type Prisma } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';
import { EnrollmentsService } from '@/modules/enrollment/enrollments.service';
import { NotificationService } from '@/modules/notification/notification.service';

import { type OrderWithCourse } from './order.mapper';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider';

const COURSE_SELECT = { select: { id: true, title: true, slug: true } } as const;

export interface CheckoutOutcome {
  enrolled: boolean;
  order: OrderWithCourse | null;
  payment: { provider: string; ref: string } | null;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentsService,
    private readonly notifications: NotificationService,
    @Inject(PAYMENT_PROVIDER) private readonly payments: PaymentProvider,
  ) {}

  /**
   * Begin acquiring a course. Free courses enroll immediately; paid courses
   * create (or reuse) a PENDING order and return a payment intent reference.
   */
  async checkout(userId: string, courseId: string): Promise<CheckoutOutcome> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null, status: CourseStatus.PUBLISHED },
      select: { id: true, priceCents: true, currency: true, title: true },
    });
    if (!course) throw new NotFoundException('Course not found or not purchasable');

    if (await this.enrollments.isActivelyEnrolled(userId, courseId)) {
      return { enrolled: true, order: null, payment: null };
    }

    if (course.priceCents === 0) {
      // The enrollment event drives the ENROLLMENT_CONFIRMED notification.
      await this.enrollments.enroll(userId, courseId);
      return { enrolled: true, order: null, payment: null };
    }

    // Reuse an outstanding pending order for this course to avoid duplicates.
    const existing = await this.prisma.order.findFirst({
      where: { userId, courseId, status: OrderStatus.PENDING },
      include: { course: COURSE_SELECT },
    });
    const order =
      existing ??
      (await this.prisma.order.create({
        data: {
          userId,
          courseId,
          amountCents: course.priceCents,
          currency: course.currency,
          provider: this.payments.name,
        },
        include: { course: COURSE_SELECT },
      }));

    const intent = await this.payments.createIntent({
      orderId: order.id,
      amountCents: order.amountCents,
      currency: order.currency,
    });
    const withRef = await this.prisma.order.update({
      where: { id: order.id },
      data: { providerRef: intent.ref },
      include: { course: COURSE_SELECT },
    });

    return {
      enrolled: false,
      order: withRef,
      payment: { provider: this.payments.name, ref: intent.ref },
    };
  }

  /**
   * Complete payment for an order (called by the PSP webhook / admin). Marks
   * PAID and grants enrollment. Idempotent for already-paid orders.
   */
  async confirm(orderId: string, providerRef?: string): Promise<OrderWithCourse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { course: { select: { title: true } } },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (order.status === OrderStatus.PAID) {
      return this.getWithCourse(orderId);
    }
    if (order.status !== OrderStatus.PENDING) {
      throw new BadRequestException(`Order cannot be paid from status ${order.status}`);
    }

    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.PAID,
        paidAt: new Date(),
        ...(providerRef ? { providerRef } : {}),
      },
    });
    await this.enrollments.enroll(order.userId, order.courseId);
    await this.notifications.notify(order.userId, {
      type: NotificationType.PAYMENT_RECEIVED,
      title: 'Payment received',
      body: `Your purchase of "${order.course.title}" is complete. Happy learning!`,
      data: { orderId, courseId: order.courseId },
    });

    return this.getWithCourse(orderId);
  }

  async refund(orderId: string): Promise<OrderWithCourse> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== OrderStatus.PAID) {
      throw new BadRequestException('Only a paid order can be refunded');
    }
    await this.prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.REFUNDED },
    });
    return this.getWithCourse(orderId);
  }

  async listMine(
    userId: string,
    skip: number,
    take: number,
  ): Promise<{ items: OrderWithCourse[]; total: number }> {
    const where: Prisma.OrderWhereInput = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: { course: COURSE_SELECT },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total };
  }

  private getWithCourse(orderId: string): Promise<OrderWithCourse> {
    return this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { course: COURSE_SELECT },
    });
  }
}
