import { EnrollmentStatus } from '@gep/types';
import { BadRequestException, Injectable } from '@nestjs/common';
import { type Enrollment, type LessonProgress } from '@prisma/client';

import { PrismaService } from '@/infra/prisma/prisma.service';

import { type UpsertLessonProgressDto } from './dto/progress.dto';
import { EnrollmentsService } from './enrollments.service';

@Injectable()
export class ProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly enrollments: EnrollmentsService,
  ) {}

  /** Record progress for a lesson and recompute the course-level progress. */
  async upsertLessonProgress(
    userId: string,
    courseId: string,
    lessonId: string,
    dto: UpsertLessonProgressDto,
  ): Promise<{ enrollment: Enrollment; lessons: LessonProgress[] }> {
    const enrollment = await this.enrollments.getActiveOrThrow(userId, courseId);

    // The lesson must belong to the enrolled course.
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, module: { courseId } },
      select: { id: true },
    });
    if (!lesson) throw new BadRequestException('Lesson does not belong to this course');

    const completed = dto.completed ?? false;
    await this.prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
      create: {
        enrollmentId: enrollment.id,
        lessonId,
        completed,
        secondsWatched: dto.secondsWatched ?? 0,
        lastPositionSeconds: dto.lastPositionSeconds ?? 0,
        completedAt: completed ? new Date() : null,
      },
      update: {
        ...(dto.secondsWatched !== undefined ? { secondsWatched: dto.secondsWatched } : {}),
        ...(dto.lastPositionSeconds !== undefined
          ? { lastPositionSeconds: dto.lastPositionSeconds }
          : {}),
        ...(dto.completed !== undefined
          ? { completed, completedAt: completed ? new Date() : null }
          : {}),
      },
    });

    return this.recompute(enrollment, courseId);
  }

  async getCourseProgress(
    userId: string,
    courseId: string,
  ): Promise<{ enrollment: Enrollment; lessons: LessonProgress[] }> {
    const enrollment = await this.enrollments.getActiveOrThrow(userId, courseId);
    const lessons = await this.prisma.lessonProgress.findMany({
      where: { enrollmentId: enrollment.id },
    });
    return { enrollment, lessons };
  }

  /** Recalculate progress % and completion from the course's total lessons. */
  private async recompute(
    enrollment: Enrollment,
    courseId: string,
  ): Promise<{ enrollment: Enrollment; lessons: LessonProgress[] }> {
    const [totalLessons, completedLessons, lessons] = await this.prisma.$transaction([
      this.prisma.lesson.count({ where: { module: { courseId } } }),
      this.prisma.lessonProgress.count({
        where: { enrollmentId: enrollment.id, completed: true },
      }),
      this.prisma.lessonProgress.findMany({ where: { enrollmentId: enrollment.id } }),
    ]);

    const progressPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    const isComplete = totalLessons > 0 && completedLessons >= totalLessons;

    const updated = await this.prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        progressPct,
        status: isComplete ? EnrollmentStatus.COMPLETED : EnrollmentStatus.ACTIVE,
        completedAt: isComplete ? (enrollment.completedAt ?? new Date()) : null,
      },
    });

    return { enrollment: updated, lessons };
  }
}
