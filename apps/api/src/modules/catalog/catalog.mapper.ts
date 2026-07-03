import {
  type CategoryDto,
  type CourseDetail,
  type CourseSummary,
  type LessonDto,
  type ModuleDto,
} from '@gep/types';
import { type Category, type Prisma } from '@prisma/client';

/** Course with the relations needed for a catalog summary. */
export type CourseWithSummary = Prisma.CourseGetPayload<{
  include: { instructor: true; category: true };
}>;

/** Course with its full curriculum. */
export type CourseWithDetail = Prisma.CourseGetPayload<{
  include: {
    instructor: true;
    category: true;
    modules: { include: { lessons: true } };
  };
}>;

export function toCategoryDto(category: Category): CategoryDto {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    parentId: category.parentId,
  };
}

export function toCourseSummary(course: CourseWithSummary): CourseSummary {
  return {
    id: course.id,
    title: course.title,
    slug: course.slug,
    subtitle: course.subtitle,
    status: course.status,
    language: course.language,
    priceCents: course.priceCents,
    currency: course.currency,
    thumbnailUrl: course.thumbnailUrl,
    publishedAt: course.publishedAt ? course.publishedAt.toISOString() : null,
    instructor: {
      id: course.instructor.id,
      firstName: course.instructor.firstName,
      lastName: course.instructor.lastName,
    },
    category: course.category
      ? { id: course.category.id, name: course.category.name, slug: course.category.slug }
      : null,
    createdAt: course.createdAt.toISOString(),
  };
}

/**
 * @param canViewContent when false, `contentKey` is stripped from non-preview
 *   lessons so unentitled viewers cannot deep-link protected media.
 */
export function toCourseDetail(course: CourseWithDetail, canViewContent: boolean): CourseDetail {
  const modules: ModuleDto[] = [...course.modules]
    .sort((a, b) => a.position - b.position)
    .map((module) => ({
      id: module.id,
      title: module.title,
      position: module.position,
      lessons: [...module.lessons]
        .sort((a, b) => a.position - b.position)
        .map((lesson): LessonDto => ({
          id: lesson.id,
          title: lesson.title,
          position: lesson.position,
          durationSeconds: lesson.durationSeconds,
          isPreview: lesson.isPreview,
          contentKey: canViewContent || lesson.isPreview ? lesson.contentKey : null,
        })),
    }));

  const lessons = modules.flatMap((m) => m.lessons);

  return {
    ...toCourseSummary(course),
    description: course.description,
    modules,
    lessonCount: lessons.length,
    totalDurationSeconds: lessons.reduce((sum, l) => sum + l.durationSeconds, 0),
  };
}
