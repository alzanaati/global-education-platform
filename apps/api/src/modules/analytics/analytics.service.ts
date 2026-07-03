import {
  type AuthenticatedUser,
  CourseStatus,
  type CourseAnalytics,
  EnrollmentStatus,
  type InstructorAnalytics,
  OrderStatus,
  type PlatformAnalytics,
  UserRole,
} from '@gep/types';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/infra/prisma/prisma.service';
import { CoursesService } from '@/modules/catalog/courses.service';

function rate(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CoursesService,
  ) {}

  async platform(): Promise<PlatformAnalytics> {
    const [
      totalUsers,
      totalInstructors,
      publishedCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      revenue,
    ] = await this.prisma.$transaction([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { roles: { has: UserRole.INSTRUCTOR }, deletedAt: null } }),
      this.prisma.course.count({ where: { status: CourseStatus.PUBLISHED, deletedAt: null } }),
      this.prisma.enrollment.count(),
      this.prisma.enrollment.count({ where: { status: EnrollmentStatus.ACTIVE } }),
      this.prisma.enrollment.count({ where: { status: EnrollmentStatus.COMPLETED } }),
      this.prisma.order.aggregate({
        _sum: { amountCents: true },
        where: { status: OrderStatus.PAID },
      }),
    ]);

    return {
      totalUsers,
      totalInstructors,
      publishedCourses,
      totalEnrollments,
      activeEnrollments,
      completedEnrollments,
      revenueCents: revenue._sum.amountCents ?? 0,
    };
  }

  async instructor(instructorId: string): Promise<InstructorAnalytics> {
    const [courses, publishedCourses, totalEnrollments, completedEnrollments, revenue] =
      await this.prisma.$transaction([
        this.prisma.course.count({ where: { instructorId, deletedAt: null } }),
        this.prisma.course.count({
          where: { instructorId, status: CourseStatus.PUBLISHED, deletedAt: null },
        }),
        this.prisma.enrollment.count({ where: { course: { instructorId } } }),
        this.prisma.enrollment.count({
          where: { course: { instructorId }, status: EnrollmentStatus.COMPLETED },
        }),
        this.prisma.order.aggregate({
          _sum: { amountCents: true },
          where: { status: OrderStatus.PAID, course: { instructorId } },
        }),
      ]);

    return {
      courses,
      publishedCourses,
      totalEnrollments,
      completedEnrollments,
      completionRate: rate(completedEnrollments, totalEnrollments),
      revenueCents: revenue._sum.amountCents ?? 0,
    };
  }

  async course(courseId: string, actor: AuthenticatedUser): Promise<CourseAnalytics> {
    // Ownership/admin gate.
    await this.courses.getOwnedOrThrow(courseId, actor);

    const [enrollments, active, completed, progress, revenue] = await this.prisma.$transaction([
      this.prisma.enrollment.count({ where: { courseId } }),
      this.prisma.enrollment.count({ where: { courseId, status: EnrollmentStatus.ACTIVE } }),
      this.prisma.enrollment.count({ where: { courseId, status: EnrollmentStatus.COMPLETED } }),
      this.prisma.enrollment.aggregate({ _avg: { progressPct: true }, where: { courseId } }),
      this.prisma.order.aggregate({
        _sum: { amountCents: true },
        where: { courseId, status: OrderStatus.PAID },
      }),
    ]);

    return {
      courseId,
      enrollments,
      activeEnrollments: active,
      completedEnrollments: completed,
      completionRate: rate(completed, enrollments),
      averageProgressPct: Math.round(progress._avg.progressPct ?? 0),
      revenueCents: revenue._sum.amountCents ?? 0,
    };
  }
}
