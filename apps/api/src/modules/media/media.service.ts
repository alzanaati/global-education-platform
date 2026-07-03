import { type AuthenticatedUser, type PlaybackUrl, type PresignedUpload } from '@gep/types';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '@/infra/prisma/prisma.service';
import { CoursesService } from '@/modules/catalog/courses.service';
import { EnrollmentsService } from '@/modules/enrollment/enrollments.service';

import { StorageService } from './storage.service';

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly courses: CoursesService,
    private readonly enrollments: EnrollmentsService,
  ) {}

  /** Issue a presigned upload URL for a lesson's media (course owner/admin). */
  async createLessonUploadUrl(
    courseId: string,
    moduleId: string,
    lessonId: string,
    actor: AuthenticatedUser,
    filename: string,
    contentType: string,
  ): Promise<PresignedUpload> {
    await this.courses.getOwnedOrThrow(courseId, actor);
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, moduleId, module: { courseId } },
      select: { id: true },
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    const key = this.storage.buildKey(`courses/${courseId}/lessons/${lessonId}`, filename);
    return this.storage.createUploadUrl(key, contentType);
  }

  /** Issue a time-limited playback URL if the viewer is entitled to the lesson. */
  async getLessonPlaybackUrl(lessonId: string, viewer: AuthenticatedUser): Promise<PlaybackUrl> {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: { module: { include: { course: { select: { id: true, instructorId: true } } } } },
    });
    if (!lesson?.contentKey) throw new NotFoundException('Lesson media not found');

    const course = lesson.module.course;
    const entitled =
      lesson.isPreview ||
      this.courses.canViewContent(course, viewer) ||
      (await this.enrollments.isActivelyEnrolled(viewer.id, course.id));

    if (!entitled) throw new ForbiddenException('You are not entitled to this lesson');

    return this.storage.createDownloadUrl(lesson.contentKey);
  }
}
