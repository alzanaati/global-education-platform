import { type CourseStatus } from './enums.js';

/** Public-facing category node. */
export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
}

/** Compact course representation for catalog listings. */
export interface CourseSummary {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  status: CourseStatus;
  language: string;
  priceCents: number;
  currency: string;
  thumbnailUrl: string | null;
  publishedAt: string | null;
  instructor: { id: string; firstName: string; lastName: string };
  category: { id: string; name: string; slug: string } | null;
  createdAt: string;
}

export interface LessonDto {
  id: string;
  title: string;
  position: number;
  durationSeconds: number;
  isPreview: boolean;
  /** Present only to entitled viewers (owner/enrolled/admin) or preview lessons. */
  contentKey: string | null;
}

export interface ModuleDto {
  id: string;
  title: string;
  position: number;
  lessons: LessonDto[];
}

/** Full course detail including its curriculum. */
export interface CourseDetail extends CourseSummary {
  description: string | null;
  modules: ModuleDto[];
  lessonCount: number;
  totalDurationSeconds: number;
}
