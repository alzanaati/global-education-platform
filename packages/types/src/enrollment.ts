import { type CourseSummary } from './catalog.js';
import { type EnrollmentStatus } from './enums.js';

export interface EnrollmentDto {
  id: string;
  status: EnrollmentStatus;
  progressPct: number;
  completedAt: string | null;
  createdAt: string;
  course: CourseSummary;
}

export interface LessonProgressDto {
  lessonId: string;
  completed: boolean;
  secondsWatched: number;
  lastPositionSeconds: number;
  completedAt: string | null;
}

/** Enrollment plus its per-lesson progress detail. */
export interface CourseProgressDto {
  enrollment: Omit<EnrollmentDto, 'course'>;
  lessons: LessonProgressDto[];
}
