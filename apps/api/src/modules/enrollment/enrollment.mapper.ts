import { type EnrollmentDto, type LessonProgressDto } from '@gep/types';
import { type LessonProgress, type Prisma } from '@prisma/client';

import { toCourseSummary } from '@/modules/catalog/catalog.mapper';

export type EnrollmentWithCourse = Prisma.EnrollmentGetPayload<{
  include: { course: { include: { instructor: true; category: true } } };
}>;

export function toEnrollmentDto(enrollment: EnrollmentWithCourse): EnrollmentDto {
  return {
    id: enrollment.id,
    status: enrollment.status,
    progressPct: enrollment.progressPct,
    completedAt: enrollment.completedAt ? enrollment.completedAt.toISOString() : null,
    createdAt: enrollment.createdAt.toISOString(),
    course: toCourseSummary(enrollment.course),
  };
}

export function toLessonProgressDto(progress: LessonProgress): LessonProgressDto {
  return {
    lessonId: progress.lessonId,
    completed: progress.completed,
    secondsWatched: progress.secondsWatched,
    lastPositionSeconds: progress.lastPositionSeconds,
    completedAt: progress.completedAt ? progress.completedAt.toISOString() : null,
  };
}
