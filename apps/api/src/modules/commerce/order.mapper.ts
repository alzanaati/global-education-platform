import { type OrderDto } from '@gep/types';
import { type Prisma } from '@prisma/client';

export type OrderWithCourse = Prisma.OrderGetPayload<{
  include: { course: { select: { id: true; title: true; slug: true } } };
}>;

export function toOrderDto(order: OrderWithCourse): OrderDto {
  return {
    id: order.id,
    courseId: order.courseId,
    amountCents: order.amountCents,
    currency: order.currency,
    status: order.status,
    provider: order.provider,
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    course: order.course
      ? { id: order.course.id, title: order.course.title, slug: order.course.slug }
      : null,
  };
}
