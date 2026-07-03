import { CourseStatus, EnrollmentStatus } from '@gep/types';
import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { type Enrollment, type Prisma } from '@prisma/client';

import { type PaginationQueryDto } from '@/common/dto/pagination-query.dto';
import { AppEvent, type EnrollmentCreatedEvent } from '@/common/events/app-events';
import { PrismaService } from '@/infra/prisma/prisma.service';

import { type EnrollmentWithCourse } from './enrollment.mapper';

const COURSE_INCLUDE = {
  course: { include: { instructor: true, category: true } },
} as const;

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Enroll a user in a PUBLISHED course. Idempotent; reactivates if needed. */
  async enroll(userId: string, courseId: string): Promise<EnrollmentWithCourse> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, deletedAt: null, status: CourseStatus.PUBLISHED },
      select: { id: true, title: true },
    });
    if (!course) throw new NotFoundException('Course not found or not published');

    const existing = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { status: true },
    });

    const enrollment = await this.prisma.enrollment.upsert({
      where: { userId_courseId: { userId, courseId } },
      update: { status: EnrollmentStatus.ACTIVE },
      create: { userId, courseId, status: EnrollmentStatus.ACTIVE },
      include: COURSE_INCLUDE,
    });

    // Emit only when access is newly granted (not on a no-op re-enroll).
    // `emitAsync` awaits listeners so downstream side-effects (notifications)
    // are durable before we return.
    if (existing?.status !== EnrollmentStatus.ACTIVE) {
      await this.events.emitAsync(AppEvent.EnrollmentCreated, {
        userId,
        courseId,
        courseTitle: course.title,
      } satisfies EnrollmentCreatedEvent);
    }

    return enrollment;
  }

  /** Cancel an active enrollment (retains progress history). */
  async unenroll(userId: string, courseId: string): Promise<void> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { id: true },
    });
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    await this.prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { status: EnrollmentStatus.CANCELLED },
    });
  }

  async listMine(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<{ items: EnrollmentWithCourse[]; total: number }> {
    const where: Prisma.EnrollmentWhereInput = { userId };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.enrollment.findMany({
        where,
        include: COURSE_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.enrollment.count({ where }),
    ]);
    return { items, total };
  }

  /** Non-throwing entitlement check used by the media layer. */
  async isActivelyEnrolled(userId: string, courseId: string): Promise<boolean> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
      select: { status: true },
    });
    return (
      enrollment !== null &&
      (enrollment.status === EnrollmentStatus.ACTIVE ||
        enrollment.status === EnrollmentStatus.COMPLETED)
    );
  }

  /** Fetch an active enrollment or throw — used by the progress service. */
  async getActiveOrThrow(userId: string, courseId: string): Promise<Enrollment> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment || enrollment.status === EnrollmentStatus.CANCELLED) {
      throw new NotFoundException('You are not enrolled in this course');
    }
    return enrollment;
  }
}
